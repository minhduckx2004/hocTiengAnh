"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"

import { getUser } from "@/lib/data"
import { LANG_COOKIE, parseLang } from "@/lib/lang"

/** Đổi ngôn ngữ đang học (Anh ↔ Trung). Lưu cookie 1 năm. */
export async function setLanguage(value: string) {
  await getUser()
  const lang = parseLang(value)
  const store = await cookies()
  store.set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" })
  revalidatePath("/", "layout")
  return lang
}
