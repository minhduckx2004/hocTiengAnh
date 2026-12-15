/** Chuẩn hoá để so sánh: thường hoá, bỏ dấu câu thừa, gộp khoảng trắng. */
export function normalize(input: string) {
  return input
    .normalize("NFC")
    .toLowerCase()
    .replace(/[“”"'‘’`´.,!?;:()[\]{}…，。！？；：、（）《》「」『』【】～]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/** Bỏ dấu tiếng Việt (dùng để so khớp lỏng). */
export function stripDiacritics(input: string) {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
}

export function levenshtein(a: string, b: string) {
  if (a === b) return 0
  if (!a.length) return b.length
  if (!b.length) return a.length
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const curr = [i]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
    }
    prev = curr
  }
  return prev[b.length]
}

/** Khoá cache: từ + nghĩa gợi ý (đã chuẩn hoá). */
export function cacheKey(term: string, hint: string) {
  return `${normalize(term)}|${normalize(hint)}`.slice(0, 300)
}

export function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export function shuffle<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

const HAN = /\p{Script=Han}/u

/** Có chứa chữ Hán không. */
export function hasHan(input: string) {
  return HAN.test(input)
}

/** Pinyin bỏ thanh điệu, bỏ khoảng trắng: "nǐ hǎo" / "ni3 hao3" / "nihao" → "nihao". */
export function tonelessPinyin(input: string) {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ü|v/g, "u")
    .replace(/[^a-z]/g, "")
}
