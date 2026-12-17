import { streamLesson } from "@/lib/teacher/claude"
import { errorResponse, jsonError, loadChapterContext, requireUserId } from "@/lib/teacher/context"

// AI viết bài giảng dài: để đủ thời gian cho cả luồng (Vercel Hobby tối đa 300 giây)
export const maxDuration = 300

/** Một lần soạn bài bị coi là treo sau chừng này phút (cho phép soạn lại). */
const STALE_MINUTES = 6

/** Giảng bài cho một chương: soạn lần đầu bằng AI (trả về dạng luồng chữ), những lần sau đọc bài đã lưu. */
export async function POST(_request: Request, ctx: RouteContext<"/api/teacher/chapters/[id]/lesson">) {
  const { supabase, userId } = await requireUserId()
  if (!userId) return jsonError("Bạn cần đăng nhập.", 401)
  const { id } = await ctx.params

  try {
    const loaded = await loadChapterContext(id)
    if (!loaded) return jsonError("Không tìm thấy chương này.", 404)
    const { chapter, info } = loaded
    if (chapter.lesson) return new Response(chapter.lesson, { headers: { "Content-Type": "text/plain; charset=utf-8" } })

    // Giữ chỗ: chỉ một yêu cầu được soạn bài cho chương này tại một thời điểm
    const staleBefore = new Date(Date.now() - STALE_MINUTES * 60_000).toISOString()
    const now = new Date().toISOString()
    const { data: claimed, error } = await supabase
      .from("teacher_chapters")
      .update({ lesson_at: now, opened_at: chapter.opened_at ?? now })
      .eq("id", id)
      .is("lesson", null)
      .or(`lesson_at.is.null,lesson_at.lt.${staleBefore}`)
      .select("id")
    if (error) throw error
    if (!claimed?.length) return jsonError("Bài giảng đang được soạn, đợi một chút rồi tải lại trang nhé.", 409)

    return streamLesson(
      info,
      async (lesson) => {
        const { error } = await supabase
          .from("teacher_chapters")
          .update({ lesson, lesson_at: new Date().toISOString() })
          .eq("id", id)
        if (error) console.error("[teacher:lesson] save", error.message)
      },
      async () => {
        await supabase.from("teacher_chapters").update({ lesson_at: null }).eq("id", id).is("lesson", null)
      }
    )
  } catch (error) {
    await supabase.from("teacher_chapters").update({ lesson_at: null }).eq("id", id).is("lesson", null)
    return errorResponse(error, "teacher:lesson")
  }
}
