import "server-only"

import { cache } from "react"

import { getUser } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"
import type { FolderColor, Lang, WordContent } from "@/lib/types"

/** Kho từ có sẵn theo chủ đề (lưu trong database, AI đã điền sẵn chi tiết). */
export type Deck = {
  slug: string
  language: Lang
  title: string
  emoji: string
  color: FolderColor
  description: string
  /** Các từ theo thứ tự thông dụng nhất trước */
  terms: string[]
}

export type DeckWithWords = Deck & { words: WordContent[] }

const COLUMNS = "slug, language, title, emoji, color, description, terms"

export const getDecks = cache(async (lang: Lang): Promise<Deck[]> => {
  await getUser()
  const supabase = await createClient()
  const { data, error } = await supabase.from("decks").select(COLUMNS).eq("language", lang).order("position")
  if (error) throw error
  return (data ?? []) as Deck[]
})

export const getDeck = cache(async (slug: string): Promise<DeckWithWords | null> => {
  await getUser()
  const supabase = await createClient()
  const [deckRes, wordsRes] = await Promise.all([
    supabase.from("decks").select(COLUMNS).eq("slug", slug).maybeSingle(),
    supabase.from("deck_words").select("content").eq("deck_slug", slug).order("position").limit(1000),
  ])
  if (deckRes.error) throw deckRes.error
  if (wordsRes.error) throw wordsRes.error
  const deck = deckRes.data as Deck | null
  if (!deck) return null
  const words = (wordsRes.data ?? []).map((row) => ({ ...(row.content as WordContent), language: deck.language }))
  return { ...deck, words }
})
