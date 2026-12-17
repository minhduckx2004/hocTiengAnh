/** Kiểu dữ liệu của Giáo viên AI (dùng chung cho server và client). */

export type QuizQuestion = {
  type: "mcq" | "true_false" | "short"
  question: string
  /** mcq: 4 lựa chọn; true_false: ["Đúng", "Sai"]; short: [] */
  options: string[]
  /** mcq/true_false: đúng nguyên văn một lựa chọn; short: đáp án chuẩn */
  answer: string
  /** short: các cách viết khác cũng tính đúng */
  accepted: string[]
  explanation: string
}

export type TeacherDocument = {
  id: string
  title: string
  file_name: string
  source_kind: "text" | "pdf"
  subject: string
  doc_language: "en" | "zh" | "vi" | "other"
  summary: string
  created_at: string
}

export type TeacherChapter = {
  id: string
  document_id: string
  position: number
  title: string
  summary: string
  start_ref: number
  end_ref: number
  lesson: string | null
  quiz: QuizQuestion[] | null
  opened_at: string | null
  best_score: number | null
}

export type TeacherMessage = { id: number; role: "user" | "assistant"; content: string; created_at: string }

export const DOC_LANGUAGE_LABEL: Record<TeacherDocument["doc_language"], string> = {
  en: "Tiếng Anh",
  zh: "Tiếng Trung",
  vi: "Tiếng Việt",
  other: "Khác",
}

/** Dấu hiệu lỗi giữa luồng chữ: phần sau nó là thông báo lỗi cho người dùng. */
export const STREAM_ERROR = "\u0000ERR:"

/** Đọc luồng chữ từ API của Giáo viên AI, gọi `onText` với toàn bộ chữ đã nhận. */
export async function readTeacherStream(res: Response, onText: (text: string) => void): Promise<{ text: string; error?: string }> {
  if (!res.ok || !res.body) {
    const json = (await res.json().catch(() => null)) as { error?: string } | null
    return { text: "", error: json?.error ?? "Không kết nối được với Giáo viên AI, thử lại nhé." }
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let text = ""
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    text += decoder.decode(value, { stream: true })
    const cut = text.indexOf(STREAM_ERROR)
    if (cut >= 0) {
      const error = text.slice(cut + STREAM_ERROR.length).trim()
      return { text: text.slice(0, cut), error: error || "Có lỗi khi gọi AI, thử lại nhé." }
    }
    onText(text)
  }
  text += decoder.decode()
  return text.trim() ? { text } : { text, error: "AI không trả lời được, thử lại nhé." }
}
