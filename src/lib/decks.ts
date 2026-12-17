import "server-only"

import { cache } from "react"

import { getKnownTerms, getUser } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import { normalize } from "@/lib/text"
import type { FolderColor, Lang, WordContent } from "@/lib/types"

/** Kho từ có sẵn (lưu trong database, AI đã điền sẵn chi tiết). */
export type Deck = {
  slug: string
  language: Lang
  /** hsk: theo cấp HSK; topic: theo chủ đề */
  kind: "topic" | "hsk"
  title: string
  emoji: string
  color: FolderColor
  description: string
  /** Các từ theo thứ tự thông dụng nhất trước */
  terms: string[]
}

/** Một dòng gọn trong danh sách từ của kho (chi tiết đầy đủ tải khi bấm vào). */
export type DeckRow = Pick<
  WordContent,
  "language" | "term" | "meaning_vi" | "part_of_speech" | "pinyin" | "han_viet" | "traditional" | "ipa_uk" | "ipa_us" | "audio_uk"
> & { position: number }

const COLUMNS = "slug, language, kind, title, emoji, color, description, terms"
const ROW_COLUMNS =
  "position, term:content->>term, meaning_vi:content->>meaning_vi, part_of_speech:content->>part_of_speech, pinyin:content->>pinyin, han_viet:content->>han_viet, traditional:content->>traditional, ipa_uk:content->>ipa_uk, ipa_us:content->>ipa_us, audio_uk:content->>audio_uk"
/** PostgREST trả tối đa 1000 dòng mỗi lần. */
const PAGE = 1000

export const getDecks = cache(async (lang: Lang): Promise<Deck[]> => {
  await getUser()
  const supabase = await createClient()
  const { data, error } = await supabase.from("decks").select(COLUMNS).eq("language", lang).order("position")
  if (error) throw error
  return (data ?? []) as Deck[]
})

export const getDeck = cache(async (slug: string): Promise<Deck | null> => {
  await getUser()
  const supabase = await createClient()
  const { data, error } = await supabase.from("decks").select(COLUMNS).eq("slug", slug).maybeSingle()
  if (error) throw error
  return data as Deck | null
})

/** Đọc hết các dòng của một kho, mỗi lần 1000 dòng. */
async function readAll<T>(slug: string, columns: string): Promise<T[]> {
  const supabase = await createClient()
  const rows: T[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("deck_words")
      .select(columns)
      .eq("deck_slug", slug)
      .order("position")
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...((data ?? []) as T[]))
    if (!data || data.length < PAGE) return rows
  }
}

/** Danh sách gọn để hiển thị (HSK 6 có hơn 1000 từ nên không gửi hết chi tiết xuống trình duyệt). */
export const getDeckRows = cache(async (deck: Deck): Promise<DeckRow[]> => {
  const rows = await readAll<Omit<DeckRow, "language">>(deck.slug, ROW_COLUMNS)
  return rows.map((r) => ({
    ...r,
    language: deck.language,
    term: r.term ?? "",
    meaning_vi: r.meaning_vi ?? "",
    pinyin: r.pinyin ?? "",
    han_viet: r.han_viet ?? "",
    traditional: r.traditional ?? "",
    ipa_uk: r.ipa_uk ?? "",
    ipa_us: r.ipa_us ?? "",
  }))
})

/** Toàn bộ chi tiết các từ (dùng khi chép kho vào sổ). */
export async function getDeckWords(deck: Deck): Promise<WordContent[]> {
  const rows = await readAll<{ content: WordContent }>(deck.slug, "content")
  return rows.map((row) => ({ ...row.content, language: deck.language }))
}

/** Chi tiết một từ trong kho. */
export async function getDeckWord(slug: string, position: number): Promise<WordContent | null> {
  const deck = await getDeck(slug)
  if (!deck) return null
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("deck_words")
    .select("content")
    .eq("deck_slug", slug)
    .eq("position", position)
    .maybeSingle()
  if (error) throw error
  return data ? { ...(data.content as WordContent), language: deck.language } : null
}

const pinyinKey = (p: string | null | undefined) => (p ?? "").normalize("NFC").toLowerCase().replace(/[^\p{L}]/gu, "")

/**
 * Từ nào trong kho đã có trong sổ. Kho HSK có chữ lặp lại với âm/nghĩa khác (得 dé, de, děi):
 * những chữ đó so thêm pinyin để người học vẫn thêm được các âm còn lại.
 */
export async function knownInDeck(deck: Deck, words: Pick<WordContent, "term" | "pinyin">[]): Promise<boolean[]> {
  const known = await getKnownTerms(deck.language)
  const counts = new Map<string, number>()
  for (const w of words) counts.set(normalize(w.term), (counts.get(normalize(w.term)) ?? 0) + 1)

  const repeated = [...new Set(words.map((w) => w.term).filter((t) => (counts.get(normalize(t)) ?? 0) > 1 && known.has(normalize(t))))]
  const readings = new Map<string, Set<string>>()
  if (repeated.length && deck.language === "zh") {
    const supabase = await createClient()
    const { data, error } = await supabase.from("words").select("term, pinyin").eq("language", "zh").in("term", repeated)
    if (error) throw error
    for (const row of data ?? []) {
      const key = normalize(row.term as string)
      if (!readings.has(key)) readings.set(key, new Set())
      readings.get(key)!.add(pinyinKey(row.pinyin as string))
    }
  }

  return words.map((w) => {
    const key = normalize(w.term)
    if (!known.has(key)) return false
    if ((counts.get(key) ?? 0) < 2 || deck.language !== "zh") return true
    return readings.get(key)?.has(pinyinKey(w.pinyin)) ?? true
  })
}
