import type { Example, Lang } from "./types"

export type { Lang }

/** Cookie lưu ngôn ngữ đang học (đọc ở server để lọc folder/từ). */
export const LANG_COOKIE = "lang"

export const LANGS: Record<Lang, { label: string; short: string; native: string; learner: string }> = {
  en: { label: "Tiếng Anh", short: "EN", native: "English", learner: "tiếng Anh" },
  zh: { label: "Tiếng Trung", short: "中", native: "中文", learner: "tiếng Trung" },
}

export const LANG_LIST: Lang[] = ["en", "zh"]

export function parseLang(value: unknown): Lang {
  return value === "zh" ? "zh" : "en"
}

/** Câu ví dụ ở ngôn ngữ gốc (tiếng Anh hoặc tiếng Trung). */
export function exampleText(ex: Pick<Example, "en" | "zh">) {
  return ex.zh ?? ex.en ?? ""
}

/** Cách đọc ngắn gọn để hiện cạnh từ: pinyin (Trung) hoặc IPA Anh-Anh. */
export function readingOf(word: { language?: Lang; pinyin?: string | null; ipa_uk?: string | null; ipa_us?: string | null }) {
  if (word.language === "zh") return word.pinyin ?? ""
  return word.ipa_uk || word.ipa_us || ""
}

/** Font hiển thị từ: chữ Hán dùng font CJK của hệ thống, tiếng Anh dùng font display. */
export function termFont(lang: Lang | undefined) {
  return lang === "zh" ? "font-han" : "font-display"
}
