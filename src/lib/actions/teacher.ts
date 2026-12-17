"use server"

import { revalidatePath } from "next/cache"

import { getUser } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import { isUuid } from "@/lib/teacher/data"

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string }

type Answer = { given: string; correct: boolean }

/** Lưu một lần làm quiz và cập nhật điểm cao nhất của chương. */
export async function saveQuizAttempt(
  chapterId: string,
  answers: Answer[]
): Promise<Result<{ score: number; best: number }>> {
  await getUser()
  if (!isUuid(chapterId) || !Array.isArray(answers) || answers.length === 0 || answers.length > 30) {
    return { ok: false, error: "Kết quả không hợp lệ." }
  }
  const clean = answers.map((a) => ({ given: String(a?.given ?? "").slice(0, 500), correct: a?.correct === true }))
  const correct = clean.filter((a) => a.correct).length
  const total = clean.length
  const score = Math.round((correct / total) * 100)

  const supabase = await createClient()
  const { data: chapter } = await supabase
    .from("teacher_chapters")
    .select("document_id, best_score")
    .eq("id", chapterId)
    .maybeSingle()
  if (!chapter) return { ok: false, error: "Không tìm thấy chương này." }

  const { error } = await supabase.from("teacher_quiz_attempts").insert({ chapter_id: chapterId, score, correct, total, answers: clean })
  if (error) return { ok: false, error: "Không lưu được kết quả." }

  const best = Math.max(score, (chapter.best_score as number | null) ?? 0)
  await supabase.from("teacher_chapters").update({ best_score: best }).eq("id", chapterId)

  revalidatePath(`/teacher/${chapter.document_id}`)
  revalidatePath("/teacher")
  return { ok: true, data: { score, best } }
}

/** Xoá tài liệu cùng mọi chương, bài giảng, hỏi đáp và kết quả quiz của nó. */
export async function deleteTeacherDocument(id: string): Promise<Result> {
  await getUser()
  if (!isUuid(id)) return { ok: false, error: "Tài liệu không hợp lệ." }
  const supabase = await createClient()
  const { error } = await supabase.from("teacher_documents").delete().eq("id", id)
  if (error) return { ok: false, error: "Không xoá được tài liệu." }
  revalidatePath("/teacher")
  return { ok: true }
}

/** Xoá lịch sử hỏi đáp của một chương. */
export async function clearChapterChat(chapterId: string): Promise<Result> {
  await getUser()
  if (!isUuid(chapterId)) return { ok: false, error: "Chương không hợp lệ." }
  const supabase = await createClient()
  const { error } = await supabase.from("teacher_messages").delete().eq("chapter_id", chapterId)
  if (error) return { ok: false, error: "Không xoá được." }
  return { ok: true }
}
