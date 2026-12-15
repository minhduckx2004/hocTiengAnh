export type Example = { en: string; vi: string }
export type Cloze = { sentence: string; answer: string; vi: string }
export type FamilyMember = { word: string; pos: string; meaning_vi: string }
export type Collocation = { phrase: string; meaning_vi: string }

export const PARTS_OF_SPEECH = [
  "noun",
  "verb",
  "adjective",
  "adverb",
  "preposition",
  "conjunction",
  "pronoun",
  "determiner",
  "interjection",
  "phrasal verb",
  "idiom",
  "phrase",
  "other",
] as const
export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number]

export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2", "unknown"] as const

/** Nội dung "làm giàu" cho một từ — do AI sinh ra, có thể sửa tay. */
export type WordContent = {
  term: string
  meaning_vi: string
  part_of_speech: string
  ipa_uk: string
  ipa_us: string
  audio_uk: string | null
  audio_us: string | null
  definition_en: string
  cefr: string | null
  examples: Example[]
  cloze: Cloze[]
  word_family: FamilyMember[]
  synonyms: string[]
  antonyms: string[]
  collocations: Collocation[]
  usage_note: string
}

export type Word = WordContent & {
  id: string
  user_id: string
  folder_id: string | null
  personal_note: string
  tags: string[]
  srs: Record<string, unknown> | null
  due_at: string
  srs_state: number
  stability: number
  lapses: number
  review_count: number
  last_reviewed_at: string | null
  correct_count: number
  wrong_count: number
  is_hard: boolean
  created_at: string
  updated_at: string
}

export type Folder = {
  id: string
  user_id: string
  parent_id: string | null
  name: string
  emoji: string
  color: FolderColor
  created_at: string
}

export type FolderWithCount = Folder & { word_count: number }

export const FOLDER_COLORS = [
  "violet",
  "sky",
  "emerald",
  "amber",
  "rose",
  "fuchsia",
  "teal",
  "orange",
] as const
export type FolderColor = (typeof FOLDER_COLORS)[number]

/** Một dòng người dùng dán vào, sau khi tách. */
export type ParsedItem = { term: string; hint: string }

/** Kết quả tra AI trả về cho màn hình xem trước. */
export type EnrichedItem = WordContent & {
  /** id tạm phía client */
  key: string
  source: "cache" | "ai"
  duplicate: { folderName: string | null } | null
}

export type QuizMode = "meaning-to-word" | "word-to-meaning" | "cloze"

export const SRS_STATE = { New: 0, Learning: 1, Review: 2, Relearning: 3 } as const
