import { NextResponse } from "next/server"

import { generateQuiz } from "@/lib/teacher/claude"
import { errorResponse, jsonError, loadChapterContext, requireUserId } from "@/lib/teacher/context"
import { CHAT_LIMIT, refundQuota, spendQuota } from "@/lib/teacher/quota"

export const maxDuration = 300

/**
 * Đề kiểm tra của một chương: tạo lần đầu bằng AI rồi lưu lại để làm lại bao nhiêu lần cũng được.
 * `{ fresh: true }` ra đề mới (tính như một câu hỏi trong hạn mức hỏi đáp).
 */
export async function POST(request: Request, ctx: RouteContext<"/api/teacher/chapters/[id]/quiz">) {
  const { supabase, userId } = await requireUserId()
  if (!userId) return jsonError("Bạn cần đăng nhập.", 401)
  const { id } = await ctx.params
  const body = (await request.json().catch(() => null)) as { fresh?: unknown } | null
  const fresh = body?.fresh === true

  let charged = false
  try {
    const loaded = await loadChapterContext(id)
    if (!loaded) return jsonError("Không tìm thấy chương này.", 404)
    if (loaded.chapter.quiz?.length && !fresh) return NextResponse.json({ questions: loaded.chapter.quiz })

    if (fresh) {
      if (!(await spendQuota(supabase, "chats", 1))) {
        return jsonError(`Hôm nay bạn đã dùng hết ${CHAT_LIMIT} lượt hỏi AI, mai ra đề mới nhé!`, 429)
      }
      charged = true
    }

    const questions = await generateQuiz(loaded.info)
    const { error } = await supabase.from("teacher_chapters").update({ quiz: questions }).eq("id", id)
    if (error) throw error
    return NextResponse.json({ questions })
  } catch (error) {
    if (charged) await refundQuota(supabase, "chats")
    return errorResponse(error, "teacher:quiz")
  }
}
