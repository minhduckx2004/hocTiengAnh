import { createClient } from "@/lib/supabase/server"

/** Xuất toàn bộ sổ từ ra CSV (mở được bằng Excel / Google Sheets, nhập được vào Anki). */
export async function GET() {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims?.sub) return new Response("Unauthorized", { status: 401 })

  const { data, error } = await supabase
    .from("words")
    .select("term, meaning_vi, part_of_speech, ipa_uk, ipa_us, definition_en, examples, synonyms, antonyms, collocations, tags, folders(name)")
    .order("created_at")
  if (error) return new Response("Export failed", { status: 500 })

  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
  const header = ["term", "meaning_vi", "part_of_speech", "ipa_uk", "ipa_us", "definition_en", "example", "synonyms", "antonyms", "collocations", "folder", "tags"]
  const lines = (data ?? []).map((w) => {
    const examples = (w.examples as { en: string; vi: string }[]) ?? []
    const collocations = (w.collocations as { phrase: string }[]) ?? []
    return [
      w.term,
      w.meaning_vi,
      w.part_of_speech,
      w.ipa_uk,
      w.ipa_us,
      w.definition_en,
      examples[0] ? `${examples[0].en} — ${examples[0].vi}` : "",
      (w.synonyms as string[]).join(", "),
      (w.antonyms as string[]).join(", "),
      collocations.map((c) => c.phrase).join(", "),
      (w.folders as unknown as { name: string } | null)?.name ?? "",
      (w.tags as string[]).join(", "),
    ]
      .map(esc)
      .join(",")
  })

  const csv = "﻿" + [header.join(","), ...lines].join("\r\n")
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lexi-tu-vung.csv"`,
    },
  })
}
