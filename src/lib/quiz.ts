import { exampleText } from "./lang"
import { escapeRegExp, hasHan, levenshtein, normalize, shuffle, stripDiacritics, tonelessPinyin } from "./text"
import type { Cloze, QuizMode, Word } from "./types"

export type QuizWord = Pick<
  Word,
  | "id"
  | "term"
  | "meaning_vi"
  | "part_of_speech"
  | "ipa_uk"
  | "ipa_us"
  | "audio_uk"
  | "audio_us"
  | "definition_en"
  | "examples"
  | "cloze"
  | "folder_id"
  | "language"
  | "pinyin"
  | "han_viet"
  | "traditional"
>

export type Question =
  | { id: string; mode: "meaning-to-word"; word: QuizWord }
  | { id: string; mode: "word-to-meaning"; word: QuizWord }
  | {
      id: string
      mode: "cloze"
      word: QuizWord
      cloze: Cloze
      options: QuizWord[]
    }

export type QuizConfigMode = QuizMode | "mixed"

/** Câu đục lỗ: ưu tiên câu AI sinh riêng, nếu không có thì đục từ câu ví dụ. */
function pickCloze(word: QuizWord): Cloze | null {
  const fromAi = (word.cloze ?? []).filter((c) => c.sentence.includes("____"))
  if (fromAi.length) return fromAi[Math.floor(Math.random() * fromAi.length)]

  for (const ex of word.examples ?? []) {
    const text = exampleText(ex)
    // Chữ Hán không có ranh giới từ → so khớp chuỗi con
    const re = hasHan(word.term)
      ? new RegExp(escapeRegExp(word.term))
      : new RegExp(`\\b${escapeRegExp(word.term)}\\b`, "i")
    const match = text.match(re)
    if (match) {
      return { sentence: text.replace(re, "____"), answer: match[0], vi: ex.vi }
    }
  }
  return null
}

/** 3 đáp án nhiễu: ưu tiên cùng loại từ và cùng folder để khó đoán mò. */
function pickDistractors(word: QuizWord, pool: QuizWord[]) {
  const others = pool.filter(
    (w) => w.id !== word.id && normalize(w.term) !== normalize(word.term)
  )
  const score = (w: QuizWord) =>
    (w.part_of_speech === word.part_of_speech ? 2 : 0) +
    (w.folder_id && w.folder_id === word.folder_id ? 1 : 0) +
    Math.random()
  return [...others].sort((a, b) => score(b) - score(a)).slice(0, 3)
}

export function canMakeCloze(word: QuizWord, poolSize: number) {
  return poolSize >= 4 && pickCloze(word) !== null
}

export function buildQuiz(words: QuizWord[], mode: QuizConfigMode, count: number): Question[] {
  const chosen = shuffle(words).slice(0, count)
  const modes: QuizMode[] = ["meaning-to-word", "word-to-meaning", "cloze"]

  return chosen.map((word, i) => {
    let m: QuizMode = mode === "mixed" ? modes[i % modes.length] : mode
    if (m === "cloze") {
      const cloze = pickCloze(word)
      if (cloze && words.length >= 4) {
        return {
          id: `${word.id}-${i}`,
          mode: "cloze",
          word,
          cloze,
          options: shuffle([word, ...pickDistractors(word, words)]),
        }
      }
      // Không đục được câu thì đổi sang dạng viết từ
      m = "meaning-to-word"
    }
    return { id: `${word.id}-${i}`, mode: m, word } as Question
  })
}

export type SpellingVerdict = "correct" | "close" | "wrong"

type SpellTarget = Pick<QuizWord, "term" | "language" | "pinyin" | "traditional">

/** Chấm "nghĩa → từ": chấp nhận sai chính tả nhẹ thành "gần đúng". */
export function checkSpelling(answer: string, word: SpellTarget): SpellingVerdict {
  if (word.language === "zh") return checkChinese(answer, word)
  const a = normalize(answer)
  const t = normalize(word.term)
  if (!a) return "wrong"
  if (a === t) return "correct"
  // Cho phép bỏ "to" ở động từ, mạo từ ở cụm danh từ
  const strip = (s: string) => s.replace(/^(to|a|an|the) /, "")
  if (strip(a) === strip(t)) return "correct"
  const distance = levenshtein(a, t)
  const tolerance = t.length <= 4 ? 1 : t.length <= 8 ? 1 : 2
  return distance <= tolerance ? "close" : "wrong"
}

/**
 * Tiếng Trung: gõ chữ Hán (giản thể hoặc phồn thể) hoặc gõ pinyin đều được.
 * Pinyin không cần dấu thanh; sai 1 chữ Hán / 1 chữ cái pinyin ở từ dài → "gần đúng".
 */
function checkChinese(answer: string, word: SpellTarget): SpellingVerdict {
  const compact = (s: string) => normalize(s).replace(/[\s·]/g, "")
  const a = compact(answer)
  if (!a) return "wrong"

  if (hasHan(a)) {
    const forms = [word.term, word.traditional].filter(Boolean).map(compact)
    if (forms.includes(a)) return "correct"
    const t = forms[0] ?? ""
    return t.length >= 3 && forms.some((f) => levenshtein(a, f) <= 1) ? "close" : "wrong"
  }

  const p = tonelessPinyin(word.pinyin ?? "")
  const given = tonelessPinyin(answer)
  if (!p || !given) return "wrong"
  if (given === p) return "correct"
  return p.length >= 6 && levenshtein(given, p) <= 1 ? "close" : "wrong"
}

/** Chấm "từ → nghĩa": khớp một trong các nghĩa (tách bởi , ; /) → tự động đúng. */
export function checkMeaning(answer: string, meaning: string): boolean {
  const loose = (s: string) => stripDiacritics(normalize(s))
  const a = loose(answer)
  if (a.length < 2) return false
  const parts = meaning
    .split(/[,;/|]| hoặc /)
    .map(loose)
    .filter((p) => p.length >= 2)
  return parts.some((p) => p === a || (a.length >= 4 && (p.includes(a) || a.includes(p))))
}

export function hintFor(word: Pick<QuizWord, "term" | "language" | "pinyin">) {
  // Tiếng Trung: chữ cái đầu của pinyin + số chữ Hán, ví dụ "x____ · 2 chữ"
  if (word.language === "zh") {
    const masked = (word.pinyin ?? "")
      .split(" ")
      .filter(Boolean)
      .map((w) => w[0] + w.slice(1).replace(/\p{L}/gu, "_"))
      .join("  ")
    const count = [...word.term].filter((ch) => hasHan(ch)).length
    return [masked, count ? `${count} chữ` : ""].filter(Boolean).join(" · ")
  }
  return word.term
    .split(" ")
    .map((w) => w[0] + w.slice(1).replace(/[a-zA-Z]/g, "_"))
    .join("  ")
}
