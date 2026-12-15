import { cookies } from "next/headers"

import { exampleText, LANG_COOKIE, parseLang } from "@/lib/lang"
import { createClient } from "@/lib/supabase/server"
import type { Example } from "@/lib/types"

type Row = Record<string, unknown> & { folders: { name: string } | null }

const COLUMNS = {
  en: ["term", "meaning_vi", "part_of_speech", "ipa_uk", "ipa_us", "definition_en", "example", "synonyms", "antonyms", "collocations", "folder", "tags"],
  zh: ["term", "traditional", "pinyin", "han_viet", "meaning_vi", "part_of_speech", "hsk", "measure_word", "definition_en", "example", "synonyms", "antonyms", "collocations", "folder", "tags"],
} as const

/** Xuất sổ từ của ngôn ngữ đang học ra CSV (mở được bằng Excel / Google Sheets, nhập được vào Anki). */
export async function GET() {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return new Response("Unauthorized", { status: 401 })

  const lang = parseLang((await cookies()).get(LANG_COOKIE)?.value)
  const { data, error } = await supabase
    .from("words")
    .select("*, folders(name)")
    .eq("language", lang)
    .order("created_at")
  if (error) return new Response("Export failed", { status: 500 })

  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
  const header = COLUMNS[lang]
  const lines = ((data ?? []) as Row[]).map((w) => {
    const examples = (w.examples as Example[]) ?? []
    const first = examples[0]
    const derived: Record<string, unknown> = {
      example: first ? [exampleText(first), first.pinyin, first.vi].filter(Boolean).join(" — ") : "",
      synonyms: (w.synonyms as string[]).join(", "),
      antonyms: (w.antonyms as string[]).join(", "),
      collocations: ((w.collocations as { phrase: string }[]) ?? []).map((c) => c.phrase).join(", "),
      folder: w.folders?.name ?? "",
      tags: (w.tags as string[]).join(", "),
    }
    return header.map((col) => esc(col in derived ? derived[col] : w[col])).join(",")
  })

  const csv = "﻿" + [header.join(","), ...lines].join("\r\n")
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mduc04-${lang === "zh" ? "tieng-trung" : "tieng-anh"}.csv"`,
    },
  })
}
