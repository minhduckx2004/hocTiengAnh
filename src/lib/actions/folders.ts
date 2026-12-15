"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { getLang, getUser } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import { FOLDER_COLORS } from "@/lib/types"

const FolderSchema = z.object({
  name: z.string().trim().min(1, { error: "Đặt tên cho folder nhé." }).max(60),
  emoji: z.string().trim().min(1).max(16).default("📚"),
  color: z.enum(FOLDER_COLORS).default("violet"),
  parent_id: z.uuid().nullable().default(null),
})

export type FolderInput = z.input<typeof FolderSchema>
type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string }

export async function createFolder(input: FolderInput): Promise<Result<{ id: string }>> {
  await getUser()
  const parsed = FolderSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" }

  const supabase = await createClient()
  // Folder mới thuộc ngôn ngữ đang học
  const language = await getLang()
  const { data, error } = await supabase
    .from("folders")
    .insert({ ...parsed.data, language })
    .select("id")
    .single()
  if (error) return { ok: false, error: "Không tạo được folder." }

  revalidatePath("/", "layout")
  return { ok: true, data: { id: data.id as string } }
}

export async function updateFolder(id: string, input: FolderInput): Promise<Result> {
  await getUser()
  const parsed = FolderSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ" }
  if (parsed.data.parent_id === id) return { ok: false, error: "Folder không thể nằm trong chính nó." }

  const supabase = await createClient()
  const { error } = await supabase.from("folders").update(parsed.data).eq("id", id)
  if (error) return { ok: false, error: "Không lưu được folder." }

  revalidatePath("/", "layout")
  return { ok: true }
}

/** Xoá folder (và folder con). Từ vựng bên trong được giữ lại ở mục "Chưa phân loại". */
export async function deleteFolder(id: string): Promise<Result> {
  await getUser()
  const supabase = await createClient()
  const { error } = await supabase.from("folders").delete().eq("id", id)
  if (error) return { ok: false, error: "Không xoá được folder." }

  revalidatePath("/", "layout")
  return { ok: true }
}
