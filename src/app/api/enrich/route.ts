import { NextResponse } from "next/server"

import { EnrichError, enrichChineseWithClaude, enrichWithClaude } from "@/lib/enrich/claude"
import { fetchAudio } from "@/lib/enrich/dictionary"
import { EnrichRequestSchema, type AiEntry, type ZhEntry } from "@/lib/enrich/schema"
import { createClient } from "@/lib/supabase/server"
import { cacheKey, normalize } from "@/lib/text"
import type { EnrichedItem, Lang, WordContent } from "@/lib/types"

export const maxDuration = 60

// Số từ mỗi người được tra bằng AI mỗi ngày. Để trống hoặc 0 = không giới hạn
// (vẫn ghi số từ đã tra vào bảng ai_usage để theo dõi chi phí).
const LIMIT_SETTING = Number(process.env.AI_DAILY_WORD_LIMIT || 0)
const DAILY_LIMIT = LIMIT_SETTING > 0 ? LIMIT_SETTING : 2_147_483_647

/** Trường riêng của tiếng Trung — để trống với từ tiếng Anh. */
const NO_ZH = { pinyin: "", han_viet: "", traditional: "", measure_word: "", hsk: null }

/** Dữ liệu cache cũ (trước khi có tiếng Trung) chưa có các trường mới. */
function fromCache(data: WordContent, language: Lang): WordContent {
  return { ...NO_ZH, ...data, language }
}

function toContent(entry: AiEntry, audio: { uk: string | null; us: string | null }): WordContent {
  return {
    language: "en",
    ...NO_ZH,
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

function toContentZh(entry: ZhEntry): WordContent {
  const term = entry.term.trim()
  return {
    language: "zh",
    term,
    meaning_vi: entry.meaning_vi.trim(),
    part_of_speech: entry.part_of_speech,
    pinyin: entry.pinyin.trim(),
    han_viet: entry.han_viet.trim().toLowerCase(),
    traditional: entry.traditional.trim() === term ? "" : entry.traditional.trim(),
    measure_word: entry.measure_word.trim(),
    hsk: entry.hsk === "unknown" ? null : entry.hsk,
    ipa_uk: "",
    ipa_us: "",
    audio_uk: null,
    audio_us: null,
    definition_en: entry.definition_en,
    cefr: null,
    examples: entry.examples.slice(0, 3),
    cloze: entry.cloze.filter((c) => c.sentence.includes("____")).slice(0, 3),
    word_family: entry.word_family.slice(0, 8),
    synonyms: entry.synonyms.slice(0, 5),
    antonyms: entry.antonyms.slice(0, 5),
    collocations: entry.collocations.slice(0, 6),
    usage_note: entry.usage_note,
  }
}

async function enrich(language: Lang, items: { term: string; hint: string }[]): Promise<(WordContent | null)[]> {
  if (language === "zh") {
    const entries = await enrichChineseWithClaude(items)
    const byIndex = new Map(entries.map((e) => [e.index, e]))
    return items.map((_, i) => {
      const entry = byIndex.get(i)
      return entry ? toContentZh(entry) : null
    })
  }
  const entries = await enrichWithClaude(items)
  const byIndex = new Map(entries.map((e) => [e.index, e]))
  const audios = await Promise.all(items.map((m, i) => fetchAudio(byIndex.get(i)?.term ?? m.term)))
  return items.map((_, i) => {
    const entry = byIndex.get(i)
    return entry ? toContent(entry, audios[i]) : null
  })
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
  const { items, language } = parsed.data

  // 1. Tra kho dùng chung trước (khoá tiếng Trung có tiền tố để không đụng tiếng Anh)
  const keys = items.map((i) => (language === "zh" ? `zh|${cacheKey(i.term, i.hint)}` : cacheKey(i.term, i.hint)))
  const { data: cached } = await supabase.from("dictionary_cache").select("key, data").in("key", keys)
  const cacheMap = new Map((cached ?? []).map((row) => [row.key as string, fromCache(row.data as WordContent, language)]))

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
      const contents = await enrich(
        language,
        missing.map(({ term, hint }) => ({ term, hint }))
      )

      const rows: { key: string; term: string; data: WordContent }[] = []
      missing.forEach((m, i) => {
        const content = contents[i]
        if (!content) return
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
    .eq("language", language)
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
