"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { getLang, getUser } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { Word } from "@/lib/types"

const ExampleSchema = z.object({
  vi: z.string().max(400),
  en: z.string().max(400).optional(),
  zh: z.string().max(400).optional(),
  pinyin: z.string().max(600).optional(),
})
const ClozeSchema = z.object({ sentence: z.string().max(400), answer: z.string().max(120), vi: z.string().max(400) })
const FamilySchema = z.object({
  word: z.string().max(80),
  pos: z.string().max(40),
  meaning_vi: z.string().max(200),
  pinyin: z.string().max(120).optional(),
})
const CollocationSchema = z.object({
  phrase: z.string().max(120),
  meaning_vi: z.string().max(200),
  pinyin: z.string().max(200).optional(),
})

const WordContentSchema = z.object({
  language: z.enum(["en", "zh"]),
  term: z.string().trim().min(1).max(120),
  meaning_vi: z.string().trim().max(300),
  part_of_speech: z.string().max(40),
  ipa_uk: z.string().max(120),
  ipa_us: z.string().max(120),
  audio_uk: z.string().url().nullable(),
  audio_us: z.string().url().nullable(),
  definition_en: z.string().max(500),
  cefr: z.string().max(10).nullable(),
  examples: z.array(ExampleSchema).max(6),
  cloze: z.array(ClozeSchema).max(6),
  word_family: z.array(FamilySchema).max(12),
  synonyms: z.array(z.string().max(80)).max(8),
  antonyms: z.array(z.string().max(80)).max(8),
  collocations: z.array(CollocationSchema).max(10),
  usage_note: z.string().max(500),
  pinyin: z.string().max(200),
  han_viet: z.string().max(200),
  traditional: z.string().max(120),
  measure_word: z.string().max(80),
  hsk: z.string().max(10).nullable(),
})

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string }

// Khi lưu có thể kèm ghi chú (vd. câu gốc trong đề mà từ được lọc ra)
const SaveItemSchema = WordContentSchema.extend({ personal_note: z.string().max(1000).optional() })

export async function saveWords(
  folderId: string | null,
  items: z.input<typeof SaveItemSchema>[]
): Promise<Result<{ count: number }>> {
  await getUser()
  const parsed = z.array(SaveItemSchema).min(1).max(500).safeParse(items)
  if (!parsed.success) return { ok: false, error: "Có dòng dữ liệu không hợp lệ, kiểm tra lại nhé." }

  const supabase = await createClient()
  const rows = parsed.data.map((item) => ({ ...item, folder_id: folderId }))
  const { error } = await supabase.from("words").insert(rows)
  if (error) {
    console.error("[saveWords]", error)
    return { ok: false, error: "Không lưu được từ vựng." }
  }

  revalidatePath("/", "layout")
  return { ok: true, data: { count: rows.length } }
}

// Không cho đổi ngôn ngữ của một từ đã lưu
const WordPatchSchema = WordContentSchema.omit({ language: true }).partial().extend({
  folder_id: z.uuid().nullable().optional(),
  personal_note: z.string().max(1000).optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(12).optional(),
})

export async function updateWord(id: string, patch: z.input<typeof WordPatchSchema>): Promise<Result> {
  await getUser()
  const parsed = WordPatchSchema.safeParse(patch)
  if (!parsed.success) return { ok: false, error: "Dữ liệu không hợp lệ." }

  const supabase = await createClient()
  const { error } = await supabase.from("words").update(parsed.data).eq("id", id)
  if (error) return { ok: false, error: "Không lưu được thay đổi." }

  revalidatePath("/", "layout")
  return { ok: true }
}

export async function deleteWords(ids: string[]): Promise<Result> {
  await getUser()
  const parsed = z.array(z.uuid()).min(1).max(500).safeParse(ids)
  if (!parsed.success) return { ok: false, error: "Dữ liệu không hợp lệ." }

  const supabase = await createClient()
  const { error } = await supabase.from("words").delete().in("id", parsed.data)
  if (error) return { ok: false, error: "Không xoá được." }

  revalidatePath("/", "layout")
  return { ok: true }
}

export async function moveWords(ids: string[], folderId: string | null): Promise<Result> {
  await getUser()
  const parsed = z
    .object({ ids: z.array(z.uuid()).min(1).max(500), folderId: z.uuid().nullable() })
    .safeParse({ ids, folderId })
  if (!parsed.success) return { ok: false, error: "Dữ liệu không hợp lệ." }

  const supabase = await createClient()
  const { error } = await supabase.from("words").update({ folder_id: parsed.data.folderId }).in("id", parsed.data.ids)
  if (error) return { ok: false, error: "Không chuyển được từ." }

  revalidatePath("/", "layout")
  return { ok: true }
}

export type SearchHit = Pick<Word, "id" | "term" | "meaning_vi" | "part_of_speech" | "ipa_uk" | "pinyin" | "language">

/** Tìm trong sổ của ngôn ngữ đang học: theo từ, nghĩa, (tiếng Trung) pinyin và phồn thể. */
export async function searchWords(q: string): Promise<SearchHit[]> {
  await getUser()
  const query = q.trim().slice(0, 60)
  if (!query) return []
  const safe = query.replace(/[%_,()*"\\]/g, " ").trim()
  if (!safe) return []

  const lang = await getLang()
  const fields = ["term", "meaning_vi", ...(lang === "zh" ? ["pinyin", "traditional"] : [])]
  const supabase = await createClient()
  const { data } = await supabase
    .from("words")
    .select("id, term, meaning_vi, part_of_speech, ipa_uk, pinyin, language")
    .eq("language", lang)
    .or(fields.map((f) => `${f}.ilike.%${safe}%`).join(","))
    .order("term")
    .limit(20)
  return (data ?? []) as SearchHit[]
}
