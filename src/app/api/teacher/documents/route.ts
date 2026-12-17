import { NextResponse } from "next/server"

import { outlineDocument } from "@/lib/teacher/claude"
import { errorResponse, jsonError, requireUserId } from "@/lib/teacher/context"
import { DOC_LIMIT, refundQuota, spendQuota } from "@/lib/teacher/quota"
import { MAX_TEACHER_FILE_BYTES, readUpload } from "@/lib/teacher/source"

// AI đọc cả tài liệu để chia chương: có thể mất 1–2 phút với file dài (Vercel Hobby tối đa 300 giây)
export const maxDuration = 300

/** Tải tài liệu lên: đọc chữ, nhờ AI chia chương, lưu lại. Bài giảng từng chương tạo khi mở lần đầu. */
export async function POST(request: Request) {
  const { supabase, userId } = await requireUserId()
  if (!userId) return jsonError("Bạn cần đăng nhập.", 401)

  const form = await request.formData().catch(() => null)
  const file = form?.get("file")
  if (!form || !(file instanceof File) || file.size === 0) return jsonError("Chưa chọn file.", 400)
  if (file.size > MAX_TEACHER_FILE_BYTES) {
    return jsonError("File lớn quá (tối đa 4 MB). Thử tách nhỏ hoặc nén PDF lại nhé.", 413)
  }

  let charged = false
  let documentId: string | null = null
  try {
    // Đọc file trước (miễn phí), hỏng thì báo luôn mà không trừ lượt
    const source = await readUpload(file)

    if (!(await spendQuota(supabase, "docs", 1))) {
      return jsonError(`Hôm nay bạn đã tải lên ${DOC_LIMIT} tài liệu, đủ lượt rồi. Mai quay lại học tiếp nhé!`, 429)
    }
    charged = true

    const outline = await outlineDocument(source, file.name)

    const { data: doc, error: docError } = await supabase
      .from("teacher_documents")
      .insert({
        title: outline.title,
        file_name: file.name.slice(0, 200),
        source_kind: source.kind,
        subject: outline.subject.trim().slice(0, 100),
        doc_language: outline.language,
        summary: outline.summary.trim().slice(0, 1000),
      })
      .select("id")
      .single()
    if (docError || !doc) throw docError ?? new Error("insert document")
    documentId = doc.id as string

    const { error: sourceError } = await supabase.from("teacher_sources").insert({
      document_id: documentId,
      blocks: source.kind === "text" ? source.blocks : null,
      pdf_base64: source.kind === "pdf" ? source.base64 : null,
      page_count: source.pageCount,
    })
    if (sourceError) throw sourceError

    const { error: chaptersError } = await supabase.from("teacher_chapters").insert(
      outline.chapters.map((c, i) => ({
        document_id: documentId,
        position: i + 1,
        title: c.title,
        summary: c.summary,
        start_ref: c.start,
        end_ref: c.end,
      }))
    )
    if (chaptersError) throw chaptersError

    return NextResponse.json({ id: documentId, chapters: outline.chapters.length })
  } catch (error) {
    if (documentId) await supabase.from("teacher_documents").delete().eq("id", documentId)
    if (charged) await refundQuota(supabase, "docs")
    return errorResponse(error, "teacher:upload")
  }
}
