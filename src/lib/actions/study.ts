"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { getUser } from "@/lib/data"
import { reviewCard, type Grade, type StoredCard } from "@/lib/srs"
import { createClient } from "@/lib/supabase/server"

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string }

const ReviewSchema = z.object({ id: z.uuid(), grade: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]) })

/** Chấm một thẻ flashcard → tính lịch ôn mới bằng FSRS và lưu lại. */
export async function reviewWord(id: string, grade: Grade): Promise<Result<{ due_at: string; srs: StoredCard }>> {
  await getUser()
  const parsed = ReviewSchema.safeParse({ id, grade })
  if (!parsed.success) return { ok: false, error: "Dữ liệu không hợp lệ." }

  const supabase = await createClient()
  const { data: word, error } = await supabase.from("words").select("id, srs").eq("id", id).maybeSingle()
  if (error || !word) return { ok: false, error: "Không tìm thấy từ." }

  const next = await reviewCard((word.srs as StoredCard | null) ?? null, parsed.data.grade)
  const [update, log] = await Promise.all([
    supabase.from("words").update(next).eq("id", id),
    supabase.from("review_logs").insert({ word_id: id, rating: parsed.data.grade }),
  ])
  if (update.error || log.error) return { ok: false, error: "Không lưu được kết quả ôn tập." }

  return { ok: true, data: { due_at: next.due_at, srs: next.srs } }
}

const QuizResultSchema = z
  .array(
    z.object({
      word_id: z.uuid(),
      mode: z.enum(["meaning-to-word", "word-to-meaning", "cloze"]),
      correct: z.boolean(),
    })
  )
  .min(1)
  .max(200)

export async function recordQuizResults(results: z.input<typeof QuizResultSchema>): Promise<Result> {
  await getUser()
  const parsed = QuizResultSchema.safeParse(results)
  if (!parsed.success) return { ok: false, error: "Dữ liệu không hợp lệ." }

  const supabase = await createClient()
  const { error } = await supabase.rpc("record_quiz_results", { p_results: parsed.data })
  if (error) {
    console.error("[recordQuizResults]", error)
    return { ok: false, error: "Không lưu được kết quả quiz." }
  }
  return { ok: true }
}

/** Gọi khi kết thúc một phiên ôn để trang chủ cập nhật số liệu. */
export async function refreshAfterStudy() {
  revalidatePath("/", "layout")
}
