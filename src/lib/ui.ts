import type { FolderColor } from "./types"

export const POS_LABELS: Record<string, { vi: string; short: string; className: string }> = {
  noun: { vi: "danh từ", short: "n", className: "bg-sky-500/12 text-sky-700 dark:text-sky-300 ring-sky-500/20" },
  verb: { vi: "động từ", short: "v", className: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20" },
  adjective: { vi: "tính từ", short: "adj", className: "bg-amber-500/14 text-amber-700 dark:text-amber-300 ring-amber-500/25" },
  adverb: { vi: "trạng từ", short: "adv", className: "bg-rose-500/12 text-rose-700 dark:text-rose-300 ring-rose-500/20" },
  preposition: { vi: "giới từ", short: "prep", className: "bg-teal-500/12 text-teal-700 dark:text-teal-300 ring-teal-500/20" },
  conjunction: { vi: "liên từ", short: "conj", className: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 ring-cyan-500/20" },
  pronoun: { vi: "đại từ", short: "pron", className: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 ring-indigo-500/20" },
  determiner: { vi: "hạn định từ", short: "det", className: "bg-slate-500/12 text-slate-700 dark:text-slate-300 ring-slate-500/20" },
  interjection: { vi: "thán từ", short: "interj", className: "bg-orange-500/12 text-orange-700 dark:text-orange-300 ring-orange-500/20" },
  "measure word": { vi: "lượng từ", short: "lượng", className: "bg-yellow-500/14 text-yellow-700 dark:text-yellow-300 ring-yellow-500/25" },
  numeral: { vi: "số từ", short: "num", className: "bg-stone-500/12 text-stone-700 dark:text-stone-300 ring-stone-500/20" },
  particle: { vi: "trợ từ", short: "part", className: "bg-pink-500/12 text-pink-700 dark:text-pink-300 ring-pink-500/20" },
  "phrasal verb": { vi: "cụm động từ", short: "phr v", className: "bg-lime-500/14 text-lime-700 dark:text-lime-300 ring-lime-500/25" },
  idiom: { vi: "thành ngữ", short: "idiom", className: "bg-fuchsia-500/12 text-fuchsia-700 dark:text-fuchsia-300 ring-fuchsia-500/20" },
  phrase: { vi: "cụm từ", short: "phr", className: "bg-violet-500/12 text-violet-700 dark:text-violet-300 ring-violet-500/20" },
  other: { vi: "khác", short: "—", className: "bg-muted text-muted-foreground ring-border" },
}

export function posInfo(pos: string) {
  return POS_LABELS[pos] ?? { vi: pos, short: pos, className: POS_LABELS.other.className }
}

export const FOLDER_STYLES: Record<FolderColor, { tile: string; dot: string; glow: string; label: string }> = {
  violet: { tile: "bg-violet-500/14 ring-violet-500/25", dot: "bg-violet-500", glow: "#8b5cf6", label: "Tím" },
  sky: { tile: "bg-sky-500/14 ring-sky-500/25", dot: "bg-sky-500", glow: "#0ea5e9", label: "Xanh trời" },
  emerald: { tile: "bg-emerald-500/14 ring-emerald-500/25", dot: "bg-emerald-500", glow: "#10b981", label: "Xanh lá" },
  amber: { tile: "bg-amber-500/16 ring-amber-500/30", dot: "bg-amber-500", glow: "#f59e0b", label: "Vàng" },
  rose: { tile: "bg-rose-500/14 ring-rose-500/25", dot: "bg-rose-500", glow: "#f43f5e", label: "Hồng" },
  fuchsia: { tile: "bg-fuchsia-500/14 ring-fuchsia-500/25", dot: "bg-fuchsia-500", glow: "#d946ef", label: "Tím hồng" },
  teal: { tile: "bg-teal-500/14 ring-teal-500/25", dot: "bg-teal-500", glow: "#14b8a6", label: "Ngọc" },
  orange: { tile: "bg-orange-500/14 ring-orange-500/25", dot: "bg-orange-500", glow: "#f97316", label: "Cam" },
}

export function folderStyle(color: string) {
  return FOLDER_STYLES[color as FolderColor] ?? FOLDER_STYLES.violet
}

export const FOLDER_EMOJIS = [
  "📚", "🌱", "🌍", "💼", "🎓", "✈️", "🍜", "💻", "🧠", "🎬",
  "🏥", "⚖️", "🎨", "🏃", "🔬", "💬", "🏠", "🎵", "💡", "⭐",
]

export function greeting(date = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Ho_Chi_Minh" }).format(date)
  )
  if (hour < 11) return "Chào buổi sáng"
  if (hour < 14) return "Chào buổi trưa"
  if (hour < 18) return "Chào buổi chiều"
  return "Chào buổi tối"
}
