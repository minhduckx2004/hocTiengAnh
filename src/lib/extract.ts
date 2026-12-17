import "server-only"

import type Anthropic from "@anthropic-ai/sdk"
import { z } from "zod"

import { EnrichError, parseWithClaude } from "@/lib/enrich/claude"
import type { Lang } from "@/lib/types"

/** Vercel giới hạn body 4,5 MB nên chặn ở 4 MB. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024
const MAX_TEXT_CHARS = 150_000

const IMAGE_TYPES = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" } as const

export const ExtractSchema = z.object({
  topic_vi: z.string().describe("Tên ngắn gọn bằng tiếng Việt cho tài liệu, tối đa 6 từ"),
  items: z.array(
    z.object({
      term: z.string().describe("Từ/cụm từ ở dạng từ điển"),
      meaning_vi: z.string().describe("Nghĩa tiếng Việt ngắn gọn, đúng với ngữ cảnh trong tài liệu"),
      context: z.string().describe("Câu hoặc cụm ngắn trích nguyên văn từ tài liệu nơi từ xuất hiện"),
    })
  ),
})
export type Extracted = z.infer<typeof ExtractSchema>

const SYSTEM_EN = `You help Vietnamese learners of English study vocabulary from real documents: exam papers (IELTS, TOEIC, THPT, VSTEP…), reading passages, articles, lecture notes, contracts.

From the document, pick the keywords that are truly worth learning, ranked from most to least important:
- topic-specific and academic vocabulary, words that carry the meaning of the passage, words a test is likely to paraphrase or ask about;
- useful phrasal verbs, collocations and fixed expressions, kept as the natural unit that appears in the text.

Skip:
- very basic words an A2 learner already knows (people, good, make, because…);
- proper names, brands, numbers, codes, URLs;
- words that only appear in test instructions (circle, paragraph, passage, statement, NOT GIVEN…) unless the document is about them.

Rules:
- term: dictionary form for single words ("mitigated" → "mitigate", "species" stays), lowercase unless it must be capitalised. No duplicates.
- meaning_vi: short Vietnamese meaning in the sense used in this document, with full diacritics.
- context: the shortest exact quote from the document that shows how it is used (max ~20 words, trim with …).
- topic_vi: a short Vietnamese title for the document, e.g. "Đề IELTS Reading: Biến đổi khí hậu".
- Only take English terms. If the document has no English, return an empty list.`

const SYSTEM_ZH = `You help Vietnamese learners of Mandarin Chinese study vocabulary from real documents: exam papers (HSK…), reading passages, articles, lesson notes.

From the document, pick the keywords that are truly worth learning, ranked from most to least important:
- topic-specific words, words that carry the meaning of the passage, words a test is likely to ask about;
- useful set phrases (成语/固定搭配) and common word combinations, kept as the natural unit that appears in the text.

Skip:
- very basic HSK 1 words a beginner already knows (我, 你, 是, 的, 了, 很, 好, 人…);
- proper names, brands, numbers, codes, URLs;
- words that only appear in test instructions (选择, 判断, 对错, 题…) unless the document is about them.

Rules:
- term: Simplified Chinese characters only (convert Traditional to Simplified), no pinyin. No duplicates.
- meaning_vi: short Vietnamese meaning in the sense used in this document, with full diacritics.
- context: the shortest exact quote from the document that shows how it is used (max ~25 characters, trim with …).
- topic_vi: a short Vietnamese title for the document, e.g. "Đề HSK 4: Du lịch".
- Only take Chinese terms. If the document has no Chinese, return an empty list.`

function extensionOf(name: string) {
  return name.toLowerCase().split(".").pop() ?? ""
}

/** Đổi file người dùng tải lên thành nội dung gửi cho Claude. */
async function toContentBlocks(file: File): Promise<Anthropic.ContentBlockParam[]> {
  const ext = extensionOf(file.name)
  const bytes = Buffer.from(await file.arrayBuffer())

  if (ext === "pdf" || file.type === "application/pdf") {
    if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") throw new EnrichError("File PDF bị hỏng hoặc không đúng định dạng.", 400)
    return [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: bytes.toString("base64") } }]
  }

  if (ext === "docx") {
    const mammoth = await import("mammoth")
    const { value } = await mammoth.extractRawText({ buffer: bytes }).catch(() => {
      throw new EnrichError("Không đọc được file Word này. Thử lưu lại thành .docx hoặc PDF.", 400)
    })
    return textBlock(value)
  }

  if (ext === "doc") throw new EnrichError("File .doc đời cũ chưa hỗ trợ — mở bằng Word rồi lưu thành .docx hoặc PDF nhé.", 400)

  if (ext in IMAGE_TYPES) {
    const media_type = IMAGE_TYPES[ext as keyof typeof IMAGE_TYPES]
    return [{ type: "image", source: { type: "base64", media_type, data: bytes.toString("base64") } }]
  }

  if (["txt", "md", "markdown", "csv", "srt", "vtt"].includes(ext) || file.type.startsWith("text/")) {
    return textBlock(new TextDecoder("utf-8").decode(bytes))
  }

  throw new EnrichError("Chỉ hỗ trợ PDF, Word (.docx), ảnh chụp (JPG, PNG) hoặc file chữ (.txt).", 400)
}

function textBlock(raw: string): Anthropic.ContentBlockParam[] {
  const text = raw.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim()
  if (text.length < 20) throw new EnrichError("File gần như không có chữ nào để lọc.", 400)
  return [{ type: "document", source: { type: "text", media_type: "text/plain", data: text.slice(0, MAX_TEXT_CHARS) } }]
}

/** Lọc ra khoảng `count` từ khoá quan trọng nhất trong file. */
export async function extractKeywords(file: File, language: Lang, count: number): Promise<Extracted> {
  return extractKeywordsFrom(await toContentBlocks(file), file.name, language, count)
}

/** Như trên, nhưng với nội dung đã có sẵn (ví dụ một chương của Giáo viên AI). */
export async function extractKeywordsFrom(
  blocks: Anthropic.ContentBlockParam[],
  name: string,
  language: Lang,
  count: number
): Promise<Extracted> {
  // Xin dư một chút vì sẽ bỏ những từ người dùng đã có trong sổ
  const ask = Math.min(Math.ceil(count * 1.5) + 5, 90)
  return parseWithClaude({
    system: language === "zh" ? SYSTEM_ZH : SYSTEM_EN,
    content: [
      ...blocks,
      { type: "text", text: `File name: ${name.slice(0, 120)}\nPick the ${ask} most important keywords from this document.` },
    ],
    schema: ExtractSchema,
    maxTokens: 12000,
    tag: "extract",
  })
}
