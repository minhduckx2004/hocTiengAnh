import "server-only"

import type { createClient } from "@/lib/supabase/server"

type Supabase = Awaited<ReturnType<typeof createClient>>

/** Đọc giới hạn từ biến môi trường: bỏ trống = mặc định, 0 = không giới hạn. */
function limitFrom(name: string, fallback: number) {
  const raw = process.env[name]?.trim()
  if (!raw) return fallback
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback
}

/** Mỗi tài liệu tốn một lần AI đọc cả file; bài giảng/quiz của từng chương tạo một lần rồi lưu lại. */
export const DOC_LIMIT = limitFrom("AI_DAILY_DOC_LIMIT", 3)
/** Số câu hỏi thêm cho Giáo viên AI mỗi ngày. */
export const CHAT_LIMIT = limitFrom("AI_DAILY_CHAT_LIMIT", 40)

/**
 * Trừ (amount > 0) hoặc hoàn lại (amount < 0) hạn mức hôm nay của người dùng.
 * Trả về false nếu đã hết lượt.
 */
export async function spendQuota(supabase: Supabase, kind: "docs" | "chats", amount: number) {
  const limit = kind === "docs" ? DOC_LIMIT : CHAT_LIMIT
  if (limit === 0) return true
  const { data, error } = await supabase.rpc("consume_ai_counter", { p_kind: kind, p_amount: amount, p_limit: limit })
  if (error) {
    console.error("[teacher:quota]", error.message)
    // Hoàn lại không được thì thôi; trừ không được thì chặn để tránh tốn tiền ngoài ý muốn
    return amount < 0
  }
  return data === true
}

export async function refundQuota(supabase: Supabase, kind: "docs" | "chats") {
  if ((kind === "docs" ? DOC_LIMIT : CHAT_LIMIT) === 0) return
  await spendQuota(supabase, kind, -1)
}
