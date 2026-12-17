"use server"

import { revalidatePath } from "next/cache"

import { getUser } from "@/lib/data"
import { getDeck, getDeckWord, getDeckWords, knownInDeck } from "@/lib/decks"
import { createClient } from "@/lib/supabase/server"
import type { WordContent } from "@/lib/types"

type Result<T = undefined> = { ok: true; data?: T } | { ok: false; error: string }

const CONTENT_KEYS = [
  "language",
  "term",
  "meaning_vi",
  "part_of_speech",
  "ipa_uk",
  "ipa_us",
  "audio_uk",
  "audio_us",
  "definition_en",
  "cefr",
  "examples",
  "cloze",
  "word_family",
  "synonyms",
  "antonyms",
  "collocations",
  "usage_note",
  "pinyin",
  "han_viet",
  "traditional",
  "measure_word",
  "hsk",
] as const satisfies readonly (keyof WordContent)[]

function pickContent(word: WordContent) {
  return Object.fromEntries(CONTENT_KEYS.filter((k) => word[k] !== undefined).map((k) => [k, word[k]]))
}

/**
 * Chép từ của một kho có sẵn vào sổ: tạo folder cùng tên (hoặc dùng lại folder đã có)
 * rồi thêm `count` từ tiếp theo chưa có trong sổ (0 = tất cả), theo thứ tự thông dụng.
 */
export async function addDeck(
  slug: string,
  count = 0
): Promise<Result<{ folderId: string; added: number; remaining: number }>> {
  await getUser()
  const deck = await getDeck(slug)
  if (!deck) return { ok: false, error: "Không tìm thấy kho từ này." }

  const words = await getDeckWords(deck)
  const known = await knownInDeck(deck, words).catch(() => null)
  if (!known) return { ok: false, error: "Không đọc được sổ từ." }
  const missing = words.filter((_, i) => !known[i])
  const fresh = count > 0 ? missing.slice(0, count) : missing

  const supabase = await createClient()
  // Dùng lại folder trùng tên (bấm thêm lần 2 không tạo folder mới)
  const { data: sameName } = await supabase
    .from("folders")
    .select("id")
    .eq("language", deck.language)
    .eq("name", deck.title)
    .is("parent_id", null)
    .limit(1)
    .maybeSingle()

  let folderId = sameName?.id as string | undefined
  if (!folderId) {
    if (!fresh.length) return { ok: false, error: "Bạn đã có đủ các từ trong kho này rồi." }
    const { data: folder, error } = await supabase
      .from("folders")
      .insert({ name: deck.title, emoji: deck.emoji, color: deck.color, language: deck.language })
      .select("id")
      .single()
    if (error || !folder) return { ok: false, error: "Không tạo được folder." }
    folderId = folder.id as string
  }

  // Chia nhỏ để mỗi request không quá nặng (kho HSK có hơn 1000 từ)
  for (let i = 0; i < fresh.length; i += 200) {
    const { error } = await supabase
      .from("words")
      .insert(fresh.slice(i, i + 200).map((w) => ({ ...pickContent({ ...w, language: deck.language }), folder_id: folderId })))
    if (error) {
      console.error("[addDeck]", error)
      revalidatePath("/", "layout")
      return { ok: false, error: i ? `Mới thêm được ${i} từ, phần còn lại bị lỗi. Bấm thêm lần nữa nhé.` : "Không thêm được từ vào sổ." }
    }
  }

  revalidatePath("/", "layout")
  return { ok: true, data: { folderId, added: fresh.length, remaining: missing.length - fresh.length } }
}

/** Chi tiết một từ trong kho (danh sách chỉ gửi bản rút gọn). */
export async function loadDeckWord(slug: string, position: number): Promise<Result<WordContent>> {
  await getUser()
  if (!Number.isInteger(position) || position < 0) return { ok: false, error: "Từ không hợp lệ." }
  const word = await getDeckWord(slug, position).catch(() => null)
  return word ? { ok: true, data: word } : { ok: false, error: "Không tải được chi tiết từ này." }
}
