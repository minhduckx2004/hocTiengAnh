"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { z } from "zod"

import { createClient } from "@/lib/supabase/server"

export type AuthState = { error?: string; message?: string } | null

const CredentialsSchema = z.object({
  email: z.email({ error: "Email không hợp lệ." }),
  password: z.string().min(6, { error: "Mật khẩu cần ít nhất 6 ký tự." }),
})

function readCredentials(formData: FormData) {
  return CredentialsSchema.safeParse({
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  })
}

export async function signIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = readCredentials(formData)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { error: "Email chưa được xác nhận. Kiểm tra hộp thư của bạn nhé." }
    }
    return { error: "Sai email hoặc mật khẩu." }
  }

  revalidatePath("/", "layout")
  redirect("/")
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = readCredentials(formData)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }

  const supabase = await createClient()
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  })

  if (error) {
    if (error.code === "user_already_exists") {
      return { error: "Email này đã có tài khoản, hãy đăng nhập." }
    }
    if (error.code === "weak_password") {
      return { error: "Mật khẩu quá yếu, thử mật khẩu dài hơn." }
    }
    if (error.code === "over_email_send_rate_limit" || error.status === 429) {
      return { error: "Có quá nhiều lượt đăng ký, thử lại sau ít phút nhé." }
    }
    if (error.status === 500) {
      console.error("[signUp]", error.code, error.message)
      return { error: "Không tạo được tài khoản lúc này, thử lại sau nhé." }
    }
    return { error: error.message }
  }

  if (!data.session) {
    return { message: "Đã gửi email xác nhận. Mở hộp thư và bấm vào link để kích hoạt tài khoản." }
  }

  revalidatePath("/", "layout")
  redirect("/")
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath("/", "layout")
  redirect("/login")
}
