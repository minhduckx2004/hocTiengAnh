import type { ParsedItem } from "./types"

/**
 * Tách văn bản dán vào thành danh sách { từ, nghĩa }.
 * Hỗ trợ: bảng copy từ Excel / Google Sheets / Word / Notion (cột cách nhau bằng Tab),
 * bảng Markdown, và các dạng "từ - nghĩa", "từ: nghĩa", "từ = nghĩa", "từ | nghĩa",
 * danh sách đánh số, hoặc chỉ có từ (AI sẽ tự điền nghĩa phổ biến nhất).
 */
const SEPARATORS = ["\t", " | ", "|", " - ", " – ", " — ", ": ", " = ", "=", ":", " -", "- "]

const HEADER_PATTERN =
  /^(từ( vựng)?|word|vocab(ulary)?|term|english|tiếng anh|stt|no\.?|#)$/i

export function parsePaste(raw: string): ParsedItem[] {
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
      const rest = parsePaste(hint)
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

    if (!term || term.length > 120) continue
    if (!/[a-zA-Z]/.test(term)) continue
    if (HEADER_PATTERN.test(term)) continue

    const key = term.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    items.push({ term, hint: hint.slice(0, 300) })
  }

  return items
}
