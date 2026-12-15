import { NextResponse } from "next/server"

import { getKnownTerms } from "@/lib/data"
import { EnrichError } from "@/lib/enrich/claude"
import { extractKeywords, MAX_FILE_BYTES } from "@/lib/extract"
import { parseLang } from "@/lib/lang"
import { createClient } from "@/lib/supabase/server"
import { hasHan, normalize } from "@/lib/text"

export const maxDuration = 60

const COUNTS = [10, 20, 30, 50]

/**
 * Nhận một file (đề thi, bài đọc, tài liệu…) và trả về các từ khoá đáng học nhất,
 * đã bỏ những từ người dùng có sẵn trong sổ. Client sẽ đưa danh sách này qua bước
 * tra từ (/api/enrich) như khi dán bảng từ.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 })
  }

  const form = await request.formData().catch(() => null)
  const file = form?.get("file")
  if (!form || !(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Chưa chọn file." }, { status: 400 })
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "File lớn quá (tối đa 4 MB). Thử tách nhỏ hoặc nén PDF lại nhé." }, { status: 413 })
  }
  const language = parseLang(form.get("language"))
  const asked = Number(form.get("count"))
  const count = COUNTS.includes(asked) ? asked : 20

  try {
    const [out, known] = await Promise.all([extractKeywords(file, language, count), getKnownTerms(language)])
    const seen = new Set<string>()
    const items: { term: string; hint: string; context: string }[] = []
    let skipped = 0
    for (const it of out.items) {
      const term = it.term.trim().slice(0, 120)
      const key = normalize(term)
      if (!key || seen.has(key)) continue
      seen.add(key)
      if (language === "zh" ? !hasHan(term) : hasHan(term)) continue
      if (known.has(key)) {
        skipped++
        continue
      }
      if (items.length < count) {
        items.push({ term, hint: it.meaning_vi.trim().slice(0, 200), context: it.context.trim().slice(0, 300) })
      }
    }
    return NextResponse.json({ topic: out.topic_vi.trim().slice(0, 60), items, skipped })
  } catch (error) {
    if (error instanceof EnrichError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[extract]", error)
    return NextResponse.json({ error: "Không lọc được từ khoá, thử lại sau." }, { status: 500 })
  }
}
