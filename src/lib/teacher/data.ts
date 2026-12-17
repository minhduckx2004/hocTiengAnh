import "server-only"

import { cache } from "react"

import { getUser } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { StoredSource } from "@/lib/teacher/source"
import type { TeacherChapter, TeacherDocument, TeacherMessage } from "@/lib/teacher/types"

const DOC_COLUMNS = "id, title, file_name, source_kind, subject, doc_language, summary, created_at"
const CHAPTER_LIST_COLUMNS = "id, document_id, position, title, summary, start_ref, end_ref, opened_at, best_score, lesson_at"

export type ChapterSummary = Omit<TeacherChapter, "lesson" | "quiz"> & { lesson_at: string | null }

export type DocumentWithProgress = TeacherDocument & {
  chapters: number
  studied: number
  tested: number
  /** Điểm quiz trung bình (cao nhất mỗi chương) của các chương đã làm */
  avgScore: number | null
}

export const getTeacherDocuments = cache(async (): Promise<DocumentWithProgress[]> => {
  await getUser()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("teacher_documents")
    .select(`${DOC_COLUMNS}, teacher_chapters(opened_at, best_score)`)
    .order("created_at", { ascending: false })
  if (error) throw error
  return (data ?? []).map((row) => {
    const { teacher_chapters: chapters, ...doc } = row as TeacherDocument & {
      teacher_chapters: { opened_at: string | null; best_score: number | null }[]
    }
    const scores = chapters.flatMap((c) => (c.best_score === null ? [] : [c.best_score]))
    return {
      ...doc,
      chapters: chapters.length,
      studied: chapters.filter((c) => c.opened_at).length,
      tested: scores.length,
      avgScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    }
  })
})

export const getTeacherDocument = cache(async (id: string) => {
  await getUser()
  if (!isUuid(id)) return null
  const supabase = await createClient()
  const [docRes, chaptersRes] = await Promise.all([
    supabase.from("teacher_documents").select(DOC_COLUMNS).eq("id", id).maybeSingle(),
    supabase.from("teacher_chapters").select(CHAPTER_LIST_COLUMNS).eq("document_id", id).order("position"),
  ])
  if (docRes.error) throw docRes.error
  if (chaptersRes.error) throw chaptersRes.error
  if (!docRes.data) return null
  return { document: docRes.data as TeacherDocument, chapters: (chaptersRes.data ?? []) as ChapterSummary[] }
})

export const getChapter = cache(async (id: string): Promise<TeacherChapter | null> => {
  await getUser()
  if (!isUuid(id)) return null
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("teacher_chapters")
    .select("id, document_id, position, title, summary, start_ref, end_ref, lesson, quiz, opened_at, best_score")
    .eq("id", id)
    .maybeSingle()
  if (error) throw error
  return data as TeacherChapter | null
})

export async function getChapterMessages(chapterId: string, limit = 60): Promise<TeacherMessage[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("teacher_messages")
    .select("id, role, content, created_at")
    .eq("chapter_id", chapterId)
    .order("id", { ascending: false })
    .limit(limit)
  if (error) throw error
  return ((data ?? []) as TeacherMessage[]).reverse()
}

export async function getQuizAttempts(chapterId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("teacher_quiz_attempts")
    .select("id, score, correct, total, created_at")
    .eq("chapter_id", chapterId)
    .order("created_at", { ascending: false })
    .limit(10)
  if (error) throw error
  return (data ?? []) as { id: string; score: number; correct: number; total: number; created_at: string }[]
}

export async function getSource(documentId: string): Promise<StoredSource | null> {
  const supabase = await createClient()
  const [{ data: doc }, { data, error }] = await Promise.all([
    supabase.from("teacher_documents").select("source_kind").eq("id", documentId).maybeSingle(),
    supabase.from("teacher_sources").select("blocks, pdf_base64, page_count").eq("document_id", documentId).maybeSingle(),
  ])
  if (error) throw error
  if (!doc || !data) return null
  return {
    kind: doc.source_kind as StoredSource["kind"],
    blocks: data.blocks as string[] | null,
    pdf_base64: data.pdf_base64 as string | null,
    page_count: data.page_count as number | null,
  }
}

export function isUuid(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
}
