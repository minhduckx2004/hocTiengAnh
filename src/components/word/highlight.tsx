import { escapeRegExp, hasHan } from "@/lib/text"

/** Tô đậm từ đang học trong câu ví dụ (tiếng Anh bắt cả dạng chia đơn giản: -s, -ed, -ing…). */
export function Highlight({ text, term }: { text: string; term: string }) {
  const base = term.trim()
  if (!base) return <>{text}</>
  const stem = base.length > 4 && base.endsWith("e") ? base.slice(0, -1) : base
  // Chữ Hán không có khoảng trắng giữa các từ → so khớp nguyên chuỗi
  const pattern = hasHan(base)
    ? new RegExp(`(${escapeRegExp(base)})`, "g")
    : new RegExp(`(\\b${escapeRegExp(stem)}[a-z]{0,4}\\b)`, "gi")
  const parts = text.split(pattern)
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="text-primary rounded bg-transparent px-0.5 font-semibold underline decoration-primary/40 decoration-2 underline-offset-4">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  )
}
