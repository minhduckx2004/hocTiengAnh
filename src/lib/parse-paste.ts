import type { Lang, ParsedItem } from "./types"

/**
 * Tách văn bản dán vào thành danh sách { từ, nghĩa }.
 * Hỗ trợ: bảng copy từ Excel / Google Sheets / Word / Notion (cột cách nhau bằng Tab),
 * bảng Markdown, và các dạng "từ - nghĩa", "từ: nghĩa", "từ = nghĩa", "từ | nghĩa",
 * danh sách đánh số, hoặc chỉ có từ (AI sẽ tự điền nghĩa phổ biến nhất).
 * Tiếng Trung còn nhận "学习 xuéxí học tập" (chữ Hán đứng đầu, không cần dấu ngăn) và dấu "：".
 */
const SEPARATORS = ["\t", " | ", "|", " - ", " – ", " — ", ": ", "：", " = ", "=", ":", " -", "- "]

const HEADER_PATTERN =
  /^(từ( vựng)?|word|vocab(ulary)?|term|english|tiếng anh|tiếng trung|chinese|汉字|中文|词语|生词|单词|stt|no\.?|#)$/i

const HAN = /\p{Script=Han}/u
/** Cụm chữ Hán ở đầu dòng + phần còn lại. */
const LEADING_HAN = /^([\p{Script=Han}·…～]+)\s*(.*)$/u

export function parsePaste(raw: string, language: Lang = "en"): ParsedItem[] {
  const items: ParsedItem[] = []
  const seen = new Set<string>()

  for (const originalLine of raw.split(/\r?\n/)) {
    let line = originalLine.replace(/ /g, " ").trim()
    if (!line) continue

    // Bảng Markdown: bỏ hàng kẻ |---|---|
    if (/^\|?\s*:?-{2,}/.test(line)) continue
    if (line.startsWith("|")) line = line.replace(/^\|/, "").replace(/\|$/, "").trim()

    // Bỏ số thứ tự / gạch đầu dòng: "1. ", "1) ", "- ", "• ", "* "
    line = line.replace(/^(\d+[.)]\s+|[-•*+]\s+)/, "")

    let term = line
    let hint = ""
    for (const sep of SEPARATORS) {
      const idx = line.indexOf(sep)
      if (idx > 0) {
        term = line.slice(0, idx)
        hint = line.slice(idx + sep.length)
        break
      }
    }

    // Nếu cột đầu là số thứ tự (bảng có cột STT) thì bỏ cột đó
    if (/^\d+$/.test(term.trim()) && hint) {
      const rest = parsePaste(hint, language)
      if (rest[0]) {
        term = rest[0].term
        hint = rest[0].hint
      }
    }

    term = term.trim().replace(/\s+/g, " ")
    hint = hint
      .split("\t")
      .map((s) => s.trim())
      .filter(Boolean)
      .join(" | ")
      .trim()

    if (language === "zh") {
      // "nghĩa - 汉字" → đảo lại cho chữ Hán đứng trước
      if (!HAN.test(term) && HAN.test(hint)) [term, hint] = [hint.split(" | ")[0], [term, ...hint.split(" | ").slice(1)].join(" | ")]
      // Tách chữ Hán khỏi pinyin / nghĩa viết liền phía sau: "学习 (xuéxí)" hoặc "学习 xuéxí học tập"
      const match = term.match(LEADING_HAN)
      if (match && match[2]) {
        term = match[1]
        hint = [match[2].trim(), hint].filter(Boolean).join(" | ")
      }
    }

    if (!term || term.length > 120) continue
    if (language === "zh" ? !HAN.test(term) && !/[a-zA-Z]/.test(term) : !/[a-zA-Z]/.test(term)) continue
    if (HEADER_PATTERN.test(term)) continue

    const key = term.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    items.push({ term, hint: hint.slice(0, 300) })
  }

  return items
}
