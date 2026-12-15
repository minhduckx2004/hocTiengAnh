import { NextResponse } from "next/server"

import { EnrichError, enrichWithClaude } from "@/lib/enrich/claude"
import { fetchAudio } from "@/lib/enrich/dictionary"
import { EnrichRequestSchema, type AiEntry } from "@/lib/enrich/schema"
import { createClient } from "@/lib/supabase/server"
import { cacheKey, normalize } from "@/lib/text"
import type { EnrichedItem, WordContent } from "@/lib/types"

export const maxDuration = 60

const DAILY_LIMIT = Number(process.env.AI_DAILY_WORD_LIMIT ?? 300)

function toContent(entry: AiEntry, audio: { uk: string | null; us: string | null }): WordContent {
  return {
    term: entry.term.trim(),
    meaning_vi: entry.meaning_vi.trim(),
    part_of_speech: entry.part_of_speech,
    ipa_uk: entry.ipa_uk,
    ipa_us: entry.ipa_us,
    audio_uk: audio.uk,
    audio_us: audio.us,
    definition_en: entry.definition_en,
    cefr: entry.cefr === "unknown" ? null : entry.cefr,
    examples: entry.examples.slice(0, 3),
    cloze: entry.cloze.filter((c) => c.sentence.includes("____")).slice(0, 3),
    word_family: entry.word_family.slice(0, 8),
    synonyms: entry.synonyms.slice(0, 5),
    antonyms: entry.antonyms.slice(0, 5),
    collocations: entry.collocations.slice(0, 6),
    usage_note: entry.usage_note,
  }
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 })
  }

  const parsed = EnrichRequestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 })
  }
  const items = parsed.data.items

  // 1. Tra kho dùng chung trước
  const keys = items.map((i) => cacheKey(i.term, i.hint))
  const { data: cached } = await supabase.from("dictionary_cache").select("key, data").in("key", keys)
  const cacheMap = new Map((cached ?? []).map((row) => [row.key as string, row.data as WordContent]))

  const missing = items
    .map((item, idx) => ({ ...item, idx }))
    .filter((_, idx) => !cacheMap.has(keys[idx]))

  // 2. Gọi AI cho những từ chưa có
  const fresh = new Map<number, WordContent>()
  if (missing.length) {
    const { data: allowed, error: quotaError } = await supabase.rpc("consume_ai_quota", {
      p_words: missing.length,
      p_limit: DAILY_LIMIT,
    })
    if (quotaError) {
      console.error("[enrich] quota", quotaError)
      return NextResponse.json({ error: "Không kiểm tra được hạn mức AI." }, { status: 500 })
    }
    if (!allowed) {
      return NextResponse.json(
        { error: `Hôm nay bạn đã dùng hết hạn mức ${DAILY_LIMIT} từ tra bằng AI. Mai quay lại nhé!` },
        { status: 429 }
      )
    }

    try {
      const entries = await enrichWithClaude(missing.map(({ term, hint }) => ({ term, hint })))
      const byIndex = new Map(entries.map((e) => [e.index, e]))
      const audios = await Promise.all(
        missing.map((m, i) => fetchAudio(byIndex.get(i)?.term ?? m.term))
      )

      const rows: { key: string; term: string; data: WordContent }[] = []
      missing.forEach((m, i) => {
        const entry = byIndex.get(i)
        if (!entry) return
        const content = toContent(entry, audios[i])
        fresh.set(m.idx, content)
        rows.push({ key: keys[m.idx], term: content.term, data: content })
      })

      if (rows.length) {
        await supabase.from("dictionary_cache").upsert(rows, { onConflict: "key", ignoreDuplicates: true })
      }
      // Hoàn lại hạn mức cho những từ AI bỏ sót
      const skipped = missing.length - rows.length
      if (skipped > 0) await supabase.rpc("consume_ai_quota", { p_words: -skipped, p_limit: DAILY_LIMIT })
    } catch (error) {
      await supabase.rpc("consume_ai_quota", { p_words: -missing.length, p_limit: DAILY_LIMIT })
      const status = error instanceof EnrichError ? error.status : 500
      const message = error instanceof Error ? error.message : "Có lỗi khi tra từ."
      return NextResponse.json({ error: message }, { status })
    }
  }

  // 3. Đánh dấu từ đã có trong sổ của user
  const terms = items.map((i, idx) => (cacheMap.get(keys[idx]) ?? fresh.get(idx))?.term ?? i.term)
  const { data: existing } = await supabase
    .from("words")
    .select("term, folders(name)")
    .in("term", [...new Set([...terms, ...terms.map((t) => t.toLowerCase())])])
  const existingMap = new Map(
    (existing ?? []).map((w) => [
      normalize(w.term as string),
      ((w.folders as unknown as { name: string } | null)?.name ?? null) as string | null,
    ])
  )

  const result: (EnrichedItem | null)[] = items.map((item, idx) => {
    const content = cacheMap.get(keys[idx]) ?? fresh.get(idx)
    if (!content) return null
    const dupKey = normalize(content.term)
    return {
      ...content,
      key: `${idx}-${keys[idx]}`,
      source: cacheMap.has(keys[idx]) ? "cache" : "ai",
      duplicate: existingMap.has(dupKey) ? { folderName: existingMap.get(dupKey) ?? null } : null,
    }
  })

  return NextResponse.json({ items: result })
}
