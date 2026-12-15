import { z } from "zod"

import { CEFR_LEVELS, EN_PARTS_OF_SPEECH, HSK_LEVELS, ZH_PARTS_OF_SPEECH } from "@/lib/types"

export const AiEntrySchema = z.object({
  index: z.number().int().describe("The index of the input item this entry answers"),
  term: z.string().describe("Clean headword or phrase"),
  part_of_speech: z.enum(EN_PARTS_OF_SPEECH),
  ipa_uk: z.string().describe("British IPA between slashes"),
  ipa_us: z.string().describe("American IPA between slashes"),
  meaning_vi: z.string().describe("Short Vietnamese meaning for the chosen sense"),
  definition_en: z.string().describe("Learner-dictionary style English definition"),
  cefr: z.enum(CEFR_LEVELS),
  examples: z.array(z.object({ en: z.string(), vi: z.string() })),
  cloze: z.array(
    z.object({
      sentence: z.string().describe("Sentence with the target replaced by ____"),
      answer: z.string().describe("Exact text that was replaced"),
      vi: z.string(),
    })
  ),
  word_family: z.array(
    z.object({ word: z.string(), pos: z.string(), meaning_vi: z.string() })
  ),
  synonyms: z.array(z.string()),
  antonyms: z.array(z.string()),
  collocations: z.array(z.object({ phrase: z.string(), meaning_vi: z.string() })),
  usage_note: z.string().describe("Short usage note in Vietnamese, or empty string"),
})

export const AiResponseSchema = z.object({
  entries: z.array(AiEntrySchema),
})

export type AiEntry = z.infer<typeof AiEntrySchema>

/** Mục từ tiếng Trung (giản thể) cho người Việt. */
export const ZhEntrySchema = z.object({
  index: z.number().int().describe("The index of the input item this entry answers"),
  term: z.string().describe("Headword in Simplified Chinese characters"),
  traditional: z.string().describe("Traditional Chinese form (same as term when identical)"),
  pinyin: z.string().describe("Hanyu Pinyin with tone marks, e.g. \"xuéxí\""),
  han_viet: z.string().describe("Sino-Vietnamese reading, lowercase, one syllable per character, e.g. \"học tập\""),
  part_of_speech: z.enum(ZH_PARTS_OF_SPEECH),
  meaning_vi: z.string().describe("Short Vietnamese meaning for the chosen sense"),
  definition_en: z.string().describe("Short English gloss"),
  hsk: z.enum(HSK_LEVELS),
  measure_word: z.string().describe("Common measure word(s) for a noun, e.g. \"本 (běn)\", or empty string"),
  examples: z.array(z.object({ zh: z.string(), pinyin: z.string(), vi: z.string() })),
  cloze: z.array(
    z.object({
      sentence: z.string().describe("Chinese sentence with the target replaced by ____"),
      answer: z.string().describe("Exact Chinese text that was replaced"),
      vi: z.string(),
    })
  ),
  word_family: z.array(z.object({ word: z.string(), pinyin: z.string(), pos: z.string(), meaning_vi: z.string() })),
  synonyms: z.array(z.string()),
  antonyms: z.array(z.string()),
  collocations: z.array(z.object({ phrase: z.string(), pinyin: z.string(), meaning_vi: z.string() })),
  usage_note: z.string().describe("Short usage note in Vietnamese, or empty string"),
})

export const ZhResponseSchema = z.object({
  entries: z.array(ZhEntrySchema),
})

export type ZhEntry = z.infer<typeof ZhEntrySchema>

export const EnrichRequestSchema = z.object({
  language: z.enum(["en", "zh"]).default("en"),
  items: z
    .array(
      z.object({
        term: z.string().trim().min(1).max(120),
        hint: z.string().max(300).default(""),
      })
    )
    .min(1)
    .max(8),
})
