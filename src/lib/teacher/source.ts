import "server-only"

import type Anthropic from "@anthropic-ai/sdk"

import { EnrichError } from "@/lib/enrich/claude"

/** Body request trên Vercel tối đa 4,5 MB nên chặn ở 4 MB. */
export const MAX_TEACHER_FILE_BYTES = 4 * 1024 * 1024
/** Khoảng 60–80 nghìn token: đủ cho một tập tài liệu học dày, giữ chi phí chia chương vừa phải. */
const MAX_TEXT_CHARS = 250_000
const MAX_PDF_PAGES = 100
/** Gộp các dòng ngắn thành đoạn khoảng chừng này ký tự để AI chia chương theo số đoạn. */
const BLOCK_TARGET = 700
/** PDF có ít chữ hơn mức này mỗi trang coi như bản scan (ảnh). */
const SCANNED_CHARS_PER_PAGE = 150

export type ParsedSource =
  | { kind: "text"; blocks: string[]; pageCount: number | null }
  | { kind: "pdf"; base64: string; pageCount: number }

export type StoredSource = { kind: "text" | "pdf"; blocks: string[] | null; pdf_base64: string | null; page_count: number | null }

function toBlocks(raw: string): string[] {
  const paragraphs = raw
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) =>
      p
        .split("\n")
        .map((line) => line.replace(/[ \t ]+/g, " ").trim())
        .filter(Boolean)
        .join("\n")
    )
    .filter(Boolean)

  const blocks: string[] = []
  let current = ""
  for (const p of paragraphs) {
    if (current && current.length + p.length > BLOCK_TARGET) {
      blocks.push(current)
      current = p
    } else {
      current = current ? `${current}\n${p}` : p
    }
  }
  if (current) blocks.push(current)

  const total = blocks.reduce((n, b) => n + b.length, 0)
  if (total < 80) throw new EnrichError("Tài liệu gần như không có chữ nào để học.", 400)
  if (total > MAX_TEXT_CHARS) {
    throw new EnrichError("Tài liệu dài quá (tối đa khoảng 100 trang). Hãy tách thành nhiều phần rồi tải lên từng phần nhé.", 413)
  }
  return blocks
}

/** Đọc file người dùng tải lên: lấy chữ nếu được, PDF scan thì giữ nguyên file. */
export async function readUpload(file: File): Promise<ParsedSource> {
  const ext = file.name.toLowerCase().split(".").pop() ?? ""
  const bytes = new Uint8Array(await file.arrayBuffer())

  if (ext === "pdf" || file.type === "application/pdf") {
    if (Buffer.from(bytes.subarray(0, 5)).toString("latin1") !== "%PDF-") {
      throw new EnrichError("File PDF bị hỏng hoặc không đúng định dạng.", 400)
    }
    const { extractText, getDocumentProxy } = await import("unpdf")
    // unpdf có thể chiếm (detach) buffer nên đưa bản sao
    const pdf = await getDocumentProxy(bytes.slice()).catch(() => {
      throw new EnrichError("Không mở được file PDF này (có thể đang bị đặt mật khẩu).", 400)
    })
    const { totalPages, text } = await extractText(pdf, { mergePages: false })
    if (totalPages > MAX_PDF_PAGES) {
      throw new EnrichError(`PDF có ${totalPages} trang, tối đa ${MAX_PDF_PAGES} trang. Hãy tách nhỏ rồi tải lên từng phần nhé.`, 413)
    }
    const chars = text.join("").replace(/\s/g, "").length
    if (chars >= SCANNED_CHARS_PER_PAGE * totalPages * 0.5) {
      return { kind: "text", blocks: toBlocks(text.join("\n\n")), pageCount: totalPages }
    }
    // PDF dạng ảnh scan: gửi nguyên trang cho AI đọc
    return { kind: "pdf", base64: Buffer.from(bytes).toString("base64"), pageCount: totalPages }
  }

  if (ext === "docx") {
    const mammoth = await import("mammoth")
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) }).catch(() => {
      throw new EnrichError("Không đọc được file Word này. Thử lưu lại thành .docx hoặc PDF.", 400)
    })
    return { kind: "text", blocks: toBlocks(value), pageCount: null }
  }

  if (ext === "doc") throw new EnrichError("File .doc đời cũ chưa hỗ trợ: mở bằng Word rồi lưu thành .docx hoặc PDF nhé.", 400)

  if (["txt", "md", "markdown"].includes(ext) || file.type.startsWith("text/")) {
    return { kind: "text", blocks: toBlocks(new TextDecoder("utf-8").decode(bytes)), pageCount: null }
  }

  throw new EnrichError("Giáo viên AI đọc được PDF, Word (.docx) hoặc file chữ (.txt).", 400)
}

/** Toàn bộ tài liệu cho bước chia chương: đoạn văn được đánh số [1], [2]… để AI chỉ ra phạm vi. */
export function outlineContent(source: ParsedSource): Anthropic.Beta.BetaContentBlockParam {
  if (source.kind === "pdf") {
    return { type: "document", source: { type: "base64", media_type: "application/pdf", data: source.base64 } }
  }
  return {
    type: "document",
    source: {
      type: "text",
      media_type: "text/plain",
      data: source.blocks.map((b, i) => `[${i + 1}] ${b}`).join("\n\n"),
    },
  }
}

/** Số đoạn (text) hoặc số trang (pdf) của tài liệu. */
export function sourceLength(source: ParsedSource) {
  return source.kind === "pdf" ? source.pageCount : source.blocks.length
}

/** Cắt các trang của một chương ra thành một file PDF nhỏ (base64). */
export async function chapterPdf(pdfBase64: string, chapter: { start_ref: number; end_ref: number }) {
  const { PDFDocument } = await import("pdf-lib")
  const original = await PDFDocument.load(Buffer.from(pdfBase64, "base64"), { ignoreEncryption: true })
  const last = original.getPageCount()
  const from = Math.min(Math.max(chapter.start_ref, 1), last)
  const to = Math.min(Math.max(chapter.end_ref, from), last)
  const part = await PDFDocument.create()
  const pages = await part.copyPages(
    original,
    Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i)
  )
  pages.forEach((p) => part.addPage(p))
  return Buffer.from(await part.save()).toString("base64")
}

/** Nội dung riêng của một chương, đánh dấu để được cache giữa các lần gọi (bài giảng, hỏi đáp, quiz). */
export async function chapterContent(
  source: StoredSource,
  chapter: { start_ref: number; end_ref: number; title: string }
): Promise<Anthropic.Beta.BetaContentBlockParam> {
  if (source.kind === "pdf" && source.pdf_base64) {
    return {
      type: "document",
      title: chapter.title,
      source: { type: "base64", media_type: "application/pdf", data: await chapterPdf(source.pdf_base64, chapter) },
      cache_control: { type: "ephemeral" },
    }
  }
  return {
    type: "document",
    title: chapter.title,
    source: { type: "text", media_type: "text/plain", data: chapterText(source, chapter) || (source.blocks ?? []).join("\n\n") },
    cache_control: { type: "ephemeral" },
  }
}

/** Chữ của một chương (để lọc từ khoá); PDF scan thì trả về null. */
export function chapterText(source: StoredSource, chapter: { start_ref: number; end_ref: number }) {
  if (source.kind !== "text" || !source.blocks) return null
  return source.blocks.slice(Math.max(chapter.start_ref - 1, 0), chapter.end_ref).join("\n\n")
}
