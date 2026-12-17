import levels from "@/lib/hsk-levels.json"
import { normalize } from "@/lib/text"
import type { WordContent } from "@/lib/types"

const LEVELS = levels as Record<string, string>

/**
 * Cấp HSK 3.0 theo danh sách chính thức (cấp thấp nhất nếu từ xuất hiện nhiều lần).
 * Từ không có trong danh sách trả về null: không dùng cấp do AI đoán.
 */
export function officialHsk(term: string): WordContent["hsk"] {
  return (LEVELS[normalize(term)] as WordContent["hsk"]) ?? null
}
