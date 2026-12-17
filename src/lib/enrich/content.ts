import { officialHsk } from "@/lib/hsk"
import type { Lang, WordContent } from "@/lib/types"

import type { AiEntry, ZhEntry } from "./schema"

/** Trường riêng của tiếng Trung — để trống với từ tiếng Anh. */
export const NO_ZH = { pinyin: "", han_viet: "", traditional: "", measure_word: "", hsk: null }

/** Dữ liệu cache cũ (trước khi có tiếng Trung) chưa có các trường mới. */
export function fromCache(data: WordContent, language: Lang): WordContent {
  const content = { ...NO_ZH, ...data, language }
  // Cấp HSK luôn lấy theo danh sách chính thức
  return language === "zh" ? { ...content, hsk: officialHsk(content.term) } : content
}

export function toContent(entry: AiEntry, audio: { uk: string | null; us: string | null }): WordContent {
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

export function toContentZh(entry: ZhEntry): WordContent {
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
    hsk: officialHsk(term),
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

