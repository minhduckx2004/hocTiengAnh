import { streamAnswer } from "@/lib/teacher/claude"
import { errorResponse, jsonError, loadChapterContext, requireUserId } from "@/lib/teacher/context"
import { getChapterMessages } from "@/lib/teacher/data"
import { CHAT_LIMIT, refundQuota, spendQuota } from "@/lib/teacher/quota"

export const maxDuration = 300

const MAX_QUESTION = 2000
/** Số tin nhắn cũ gửi kèm để AI nhớ mạch hội thoại. */
const HISTORY = 20

/** Hỏi thêm về một chương: trả lời dạng luồng chữ, lưu cả câu hỏi và câu trả lời. */
export async function POST(request: Request, ctx: RouteContext<"/api/teacher/chapters/[id]/chat">) {
  const { supabase, userId } = await requireUserId()
  if (!userId) return jsonError("Bạn cần đăng nhập.", 401)
  const { id } = await ctx.params

  const body = (await request.json().catch(() => null)) as { question?: unknown } | null
  const question = typeof body?.question === "string" ? body.question.trim() : ""
  if (!question) return jsonError("Bạn chưa nhập câu hỏi.", 400)
  if (question.length > MAX_QUESTION) return jsonError(`Câu hỏi dài quá (tối đa ${MAX_QUESTION} ký tự).`, 400)

  let charged = false
  try {
    const loaded = await loadChapterContext(id)
    if (!loaded) return jsonError("Không tìm thấy chương này.", 404)

    if (!(await spendQuota(supabase, "chats", 1))) {
      return jsonError(`Hôm nay bạn đã hỏi đủ ${CHAT_LIMIT} câu rồi. Mai hỏi tiếp nhé!`, 429)
    }
    charged = true

    const history = (await getChapterMessages(id, HISTORY)).map((m) => ({ role: m.role, content: m.content }))
    // Hội thoại phải bắt đầu bằng lượt của người học
    while (history.length && history[0].role !== "user") history.shift()

    return streamAnswer(
      { ...loaded.info, lesson: loaded.chapter.lesson },
      history,
      question,
      async (answer) => {
        const { error } = await supabase.from("teacher_messages").insert([
          { chapter_id: id, role: "user", content: question },
          { chapter_id: id, role: "assistant", content: answer.slice(0, 40000) },
        ])
        if (error) console.error("[teacher:chat] save", error.message)
      },
      () => refundQuota(supabase, "chats")
    )
  } catch (error) {
    if (charged) await refundQuota(supabase, "chats")
    return errorResponse(error, "teacher:chat")
  }
}
