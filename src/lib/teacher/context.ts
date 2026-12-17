import "server-only"

import { NextResponse } from "next/server"

import { EnrichError } from "@/lib/enrich/claude"
import { createClient } from "@/lib/supabase/server"
import { getChapter, getSource, getTeacherDocument } from "@/lib/teacher/data"
import { chapterContent } from "@/lib/teacher/source"

/** Người dùng đang đăng nhập (route handler trả 401 thay vì chuyển trang). */
export async function requireUserId() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return { supabase, userId: (data?.claims?.sub as string | undefined) ?? null }
}

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}

export function errorResponse(error: unknown, tag: string) {
  if (error instanceof EnrichError) return jsonError(error.message, error.status)
  console.error(`[${tag}]`, error)
  return jsonError("Có lỗi xảy ra, thử lại sau nhé.", 500)
}

/** Mọi thứ cần để giảng / hỏi đáp / ra đề cho một chương (RLS đảm bảo chỉ chủ tài liệu đọc được). */
export async function loadChapterContext(chapterId: string) {
  const chapter = await getChapter(chapterId)
  if (!chapter) return null
  const [doc, source] = await Promise.all([getTeacherDocument(chapter.document_id), getSource(chapter.document_id)])
  if (!doc || !source) return null
  const content = await chapterContent(source, chapter)
  return {
    chapter,
    info: { document: doc.document, chapter, totalChapters: doc.chapters.length, content },
  }
}
