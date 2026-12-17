/**
 * Sinh 6 kho HSK 1–6 (chuẩn HSK 3.0, 2021) và sửa nhãn HSK của 8 kho chủ đề tiếng Trung.
 *
 * Nguồn (đều giấy phép MIT):
 * - Danh sách từ và cấp: github.com/elkmovie/hsk30 (Pleco, trích từ văn bản chính thức GF0025-2021)
 * - Pinyin, nghĩa tiếng Anh, tần suất: github.com/drkameleon/complete-hsk-vocabulary
 *
 * Cấp HSK luôn lấy theo danh sách chính thức, không để AI đoán. Nội dung (nghĩa Việt,
 * pinyin, Hán Việt, ví dụ…) dùng lại từ 8 kho chủ đề nếu có, còn lại sinh bằng prompt
 * tra từ của app (SYSTEM_PROMPT_ZH, Haiku) qua Message Batches API (rẻ hơn 50%).
 *
 * Chạy từ thư mục gốc, theo thứ tự:
 *   npx tsx --env-file=.env.local scripts/hsk/build-hsk.mts prepare   # tải nguồn, lập kế hoạch
 *   npx tsx --env-file=.env.local scripts/hsk/build-hsk.mts submit    # gửi batch các từ còn thiếu
 *   npx tsx --env-file=.env.local scripts/hsk/build-hsk.mts collect   # chờ batch xong, lưu kết quả
 *   npx tsx --env-file=.env.local scripts/hsk/build-hsk.mts sql       # xuất migration + bảng cấp HSK
 * Chạy lại submit + collect để tra lại những từ bị lỗi. Dữ liệu tạm nằm ở .hsk-cache/.
 */
import Anthropic from "@anthropic-ai/sdk"
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod"
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"

import { toContentZh } from "../../src/lib/enrich/content"
import { buildUserMessage, SYSTEM_PROMPT_ZH } from "../../src/lib/enrich/prompt"
import { ZhResponseSchema } from "../../src/lib/enrich/schema"
import { normalize, tonelessPinyin } from "../../src/lib/text"
import type { WordContent } from "../../src/lib/types"

const CACHE = ".hsk-cache"
const ELK_URL = "https://raw.githubusercontent.com/elkmovie/hsk30/main/wordlist.txt"
const DRK_URL = "https://raw.githubusercontent.com/drkameleon/complete-hsk-vocabulary/main/complete.json"
const TOPIC_SEED = "supabase/migrations/20261215160000_seed_decks.sql"
const MIGRATIONS = "supabase/migrations"
const LEVELS_JSON = "src/lib/hsk-levels.json"
// Cùng model với ENRICH_MODEL trong src/lib/enrich/claude.ts (file đó chỉ chạy được trên server)
const MODEL = "claude-haiku-5-5"
const BATCH_SIZE = 8
const EXPECTED = [500, 772, 973, 1000, 1071, 1140]
const SECTIONS = ["一级", "二级", "三级", "四级", "五级", "六级", "七一九级"]

type Official = { level: number; no: number; term: string; variants: string[]; note: string }
type DrkForm = { pinyin: string; meanings: string[] }
type DrkEntry = { simplified: string; frequency?: number; forms: { transcriptions: { pinyin: string }; meanings: string[] }[] }
type PlanItem = { key: string; level: number; term: string; hint: string; rank: number; reuse: boolean }
type Plan = { items: PlanItem[]; reused: Record<string, WordContent>; labels: Record<string, string> }

const path = (name: string) => `${CACHE}/${name}`
const readJson = <T,>(name: string): T => JSON.parse(readFileSync(path(name), "utf8")) as T
const writeJson = (name: string, data: unknown) => writeFileSync(path(name), JSON.stringify(data))
const label = (level: number) => (level >= 7 ? "7-9" : String(level))

async function download(url: string, name: string) {
  if (existsSync(path(name))) return readFileSync(path(name), "utf8")
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Không tải được ${url}: ${res.status}`)
  const text = await res.text()
  writeFileSync(path(name), text)
  return text
}

/** Đọc danh sách chính thức: "4 爸爸｜爸", "6 白（形）"… */
function parseOfficial(text: string): Official[] {
  const out: Official[] = []
  let level = 0
  for (const line of text.split(/\r?\n/)) {
    const section = SECTIONS.indexOf(line.replace("词汇表", "").trim())
    if (line.endsWith("词汇表") && section >= 0) {
      level = section + 1
      continue
    }
    const m = /^(\d+) (.+)$/.exec(line.trim())
    if (!m || !level) continue
    const raw = m[2].trim()
    const note = [...raw.matchAll(/（([^）]*)）/g)].map((x) => x[1]).join("; ")
    const variants = raw
      .replace(/（[^）]*）/g, "")
      // "称¹", "面²": chỉ số đánh dấu từ đồng tự khác nghĩa
      .replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]/g, "")
      .split("｜")
      .map((v) => v.trim())
      .filter(Boolean)
    out.push({ level, no: Number(m[1]), term: variants[0], variants, note })
  }
  return out
}

function drkForms(entry: DrkEntry | undefined): DrkForm[] {
  if (!entry) return []
  const forms = entry.forms.map((f) => ({ pinyin: f.transcriptions.pinyin, meanings: f.meanings }))
  // Bỏ cách đọc làm họ (viết hoa) nếu còn cách đọc khác
  const common = forms.filter((f) => !/^[A-ZĀÁǍÀĒÉĚÈŌÓǑÒ]/.test(f.pinyin))
  return common.length ? common : forms
}

async function prepare() {
  const official = parseOfficial(await download(ELK_URL, "wordlist.txt"))
  const drk = JSON.parse(await download(DRK_URL, "complete.json")) as DrkEntry[]
  const drkBy = new Map(drk.map((e) => [e.simplified, e]))

  const counts = [1, 2, 3, 4, 5, 6, 7].map((l) => official.filter((o) => o.level === l).length)
  console.log("Số từ theo cấp 1–6, 7–9:", counts.join(" / "))
  EXPECTED.forEach((n, i) => {
    if (counts[i] !== n) throw new Error(`Cấp ${i + 1} có ${counts[i]} từ, chuẩn là ${n}`)
  })
  const odd = official.filter((o) => !/^[㐀-鿿]+$/.test(o.term))
  if (odd.length) console.log("Mục có ký tự lạ:", odd.map((o) => `${o.level}:${o.no} ${o.term}`).join(", "))

  // Cấp thấp nhất của mỗi chữ/biến thể (dùng để gắn nhãn)
  const labels: Record<string, string> = {}
  for (const o of official) {
    for (const v of o.variants) {
      const key = normalize(v)
      const current = labels[key]
      if (!current || Number(current[0]) > o.level) labels[key] = label(o.level)
    }
  }

  // Nội dung đã có trong 8 kho chủ đề
  const topic = new Map<string, WordContent>()
  for (const m of readFileSync(TOPIC_SEED, "utf8").matchAll(/select '(zh-[^']+)'.*?\$deck\$(.*?)\$deck\$/g)) {
    for (const w of JSON.parse(m[2]) as WordContent[]) if (!topic.has(normalize(w.term))) topic.set(normalize(w.term), w)
  }

  const core = official.filter((o) => o.level <= 6)
  const termCount = new Map<string, number>()
  for (const o of core) termCount.set(normalize(o.term), (termCount.get(normalize(o.term)) ?? 0) + 1)

  const reused: Record<string, WordContent> = {}
  const firstPinyin = (term: string) => drkForms(drkBy.get(term))[0]?.pinyin ?? ""
  const items: PlanItem[] = core.map((o, idx) => {
    const key = `${o.level}-${o.no}`
    const entry = drkBy.get(o.term)
    const forms = drkForms(entry)
    const found = topic.get(normalize(o.term))
    // Chỉ dùng lại khi từ không bị lặp (đa âm/đa loại từ) và pinyin khớp một cách đọc chuẩn
    const pinyinOk = !forms.length || (!!found && forms.some((f) => tonelessPinyin(f.pinyin) === tonelessPinyin(found.pinyin)))
    const reuse = !!found && termCount.get(normalize(o.term)) === 1 && pinyinOk
    if (reuse) reused[key] = { ...found!, language: "zh", term: o.term, hsk: label(o.level) }
    const readings = forms
      .slice(0, 3)
      .map((f) => `${f.pinyin}: ${f.meanings.slice(0, 3).join("; ")}`)
      .join(" | ")
    // Chữ có nhiều mục (khác cách đọc/nghĩa): nói rõ để AI chọn đúng mục; các mục cùng chữ được tra chung một lượt
    const same = core.filter((x) => x.term === o.term)
    const prev = core[idx - 1]?.level === o.level ? core[idx - 1] : undefined
    const next = core[idx + 1]?.level === o.level ? core[idx + 1] : undefined
    const dup =
      same.length > 1
        ? `entry ${same.indexOf(o) + 1} of ${same.length} for this character in the official list (levels ${same.map((x) => x.level).join(", ")}); each entry is a different reading or sense, so pick one the other entries do not use; the list is sorted by pinyin and this entry sits between ${prev ? `${prev.term} (${firstPinyin(prev.term)})` : "the start"} and ${next ? `${next.term} (${firstPinyin(next.term)})` : "the end"}`
        : ""
    const hint = [`HSK 3.0 cấp ${o.level}`, o.note && `(${o.note})`, dup, readings && `readings — ${readings}`]
      .filter(Boolean)
      .join(" · ")
      .slice(0, 700)
    return { key, level: o.level, term: o.term, hint, rank: entry?.frequency ?? 1_000_000 + o.no, reuse }
  })

  writeJson("plan.json", { items, reused, labels } satisfies Plan)
  const fresh = items.filter((i) => !i.reuse).length
  console.log(`Tổng ${items.length} từ cấp 1–6: dùng lại ${items.length - fresh}, cần tra ${fresh}.`)
}

function loadResults(): Record<string, WordContent> {
  return existsSync(path("results.json")) ? readJson("results.json") : {}
}

async function submit() {
  const plan = readJson<Plan>("plan.json")
  const results = loadResults()
  const todo = plan.items.filter((i) => !i.reuse && !results[i.key])
  if (!todo.length) return console.log("Không còn từ nào cần tra.")

  // Gom các mục cùng chữ vào cùng một lượt tra để AI chia đúng cách đọc/nghĩa
  const units = new Map<string, PlanItem[]>()
  for (const item of todo) units.set(item.term, [...(units.get(item.term) ?? []), item])
  const chunks: PlanItem[][] = [[]]
  for (const unit of units.values()) {
    if (chunks[chunks.length - 1].length + unit.length > BATCH_SIZE) chunks.push([])
    chunks[chunks.length - 1].push(...unit)
  }

  const groups: Record<string, string[]> = {}
  const requests: Anthropic.Messages.BatchCreateParams.Request[] = []
  for (const [n, chunk] of chunks.entries()) {
    if (!chunk.length) continue
    const customId = `hsk-${Date.now().toString(36)}-${n}`
    groups[customId] = chunk.map((i) => i.key)
    requests.push({
      custom_id: customId,
      params: {
        model: MODEL,
        max_tokens: 16000,
        system: SYSTEM_PROMPT_ZH,
        messages: [{ role: "user", content: buildUserMessage(chunk.map((i) => ({ term: i.term, hint: i.hint }))) }],
        output_config: { effort: "low", format: zodOutputFormat(ZhResponseSchema) },
      },
    })
  }

  const client = new Anthropic()
  const batch = await client.messages.batches.create({ requests })
  writeJson("batch.json", { id: batch.id, groups })
  console.log(`Đã gửi batch ${batch.id}: ${requests.length} yêu cầu, ${todo.length} từ.`)
}

async function collect() {
  const { id, groups } = readJson<{ id: string; groups: Record<string, string[]> }>("batch.json")
  const plan = readJson<Plan>("plan.json")
  const byKey = new Map(plan.items.map((i) => [i.key, i]))
  const client = new Anthropic()

  for (;;) {
    const batch = await client.messages.batches.retrieve(id)
    const c = batch.request_counts
    console.log(`${new Date().toLocaleTimeString()} ${batch.processing_status}: xong ${c.succeeded}, lỗi ${c.errored}, đang chạy ${c.processing}`)
    if (batch.processing_status === "ended") break
    await new Promise((r) => setTimeout(r, 60_000))
  }

  const results = loadResults()
  const usage = existsSync(path("usage.json")) ? readJson<{ input: number; output: number }>("usage.json") : { input: 0, output: 0 }
  let ok = 0
  let failed = 0
  for await (const r of await client.messages.batches.results(id)) {
    const keys = groups[r.custom_id] ?? []
    if (r.result.type !== "succeeded") {
      failed += keys.length
      continue
    }
    const message = r.result.message
    usage.input += message.usage.input_tokens
    usage.output += message.usage.output_tokens
    const text = message.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("")
    const parsed = ZhResponseSchema.safeParse(JSON.parse(text || "null"))
    if (!parsed.success || message.stop_reason !== "end_turn") {
      failed += keys.length
      continue
    }
    const entries = new Map(parsed.data.entries.map((e) => [e.index, e]))
    keys.forEach((key, index) => {
      const entry = entries.get(index)
      const item = byKey.get(key)
      if (!entry || !item) return void failed++
      // Giữ đúng chữ trong danh sách chuẩn và cấp chính thức
      results[key] = { ...toContentZh(entry), term: item.term, hsk: label(item.level) }
      ok++
    })
  }
  writeJson("results.json", results)
  writeJson("usage.json", usage)
  // Batch rẻ hơn 50%: Haiku 5.5 còn $0.05 / $0.25 mỗi triệu token
  const cost = (usage.input * 0.05 + usage.output * 0.25) / 1e6
  console.log(`Lưu ${ok} từ, lỗi ${failed}. Tổng token: vào ${usage.input}, ra ${usage.output} ≈ $${cost.toFixed(2)}`)
}

const DECKS = [
  { emoji: "🌱", color: "emerald", desc: "Từ cơ bản nhất: chào hỏi, gia đình, số đếm, sinh hoạt hằng ngày." },
  { emoji: "🌿", color: "teal", desc: "Giao tiếp đơn giản về bản thân, trường lớp, mua sắm, đi lại." },
  { emoji: "🌳", color: "sky", desc: "Nói chuyện trôi chảy về công việc, học tập, sở thích thường ngày." },
  { emoji: "🏯", color: "violet", desc: "Diễn đạt ý kiến, kể chuyện, đọc hiểu văn bản quen thuộc." },
  { emoji: "🐉", color: "fuchsia", desc: "Đọc báo, xem phim, bàn luận các chủ đề xã hội phổ biến." },
  { emoji: "🏆", color: "amber", desc: "Từ vựng học thuật và trang trọng, đủ để học và làm việc bằng tiếng Trung." },
]

const q = (s: string) => `'${s.replace(/'/g, "''")}'`

function sql() {
  const plan = readJson<Plan>("plan.json")
  const results = loadResults()
  const missing = plan.items.filter((i) => !i.reuse && !results[i.key])
  if (missing.length) throw new Error(`Còn ${missing.length} từ chưa tra (chạy lại submit + collect): ${missing.slice(0, 10).map((m) => m.term).join(", ")}…`)

  // Bảng cấp HSK cho app (gắn nhãn khi người dùng tra từ tiếng Trung)
  writeFileSync(LEVELS_JSON, JSON.stringify(plan.labels) + "\n")

  // 1. Cột kind + sửa nhãn HSK trong 8 kho chủ đề
  const rows: string[] = []
  for (const m of readFileSync(TOPIC_SEED, "utf8").matchAll(/select '(zh-[^']+)'.*?\$deck\$(.*?)\$deck\$/g)) {
    ;(JSON.parse(m[2]) as WordContent[]).forEach((w, position) => {
      const hsk = plan.labels[normalize(w.term)] ?? null
      rows.push(`(${q(m[1])}, ${position}, ${hsk ? `${q(hsk)}::text` : "null::text"})`)
    })
  }
  writeFileSync(
    `${MIGRATIONS}/20261217090000_deck_kinds.sql`,
    `-- Phân loại kho: theo chủ đề hay theo cấp HSK
alter table public.decks add column kind text not null default 'topic' check (kind in ('topic', 'hsk'));

-- Nhãn HSK của 8 kho chủ đề lấy theo danh sách HSK 3.0 chính thức (cấp 7–9 ghi "7-9",
-- ngoài danh sách thì null) thay cho cấp do AI đoán
update public.deck_words d
set content = jsonb_set(d.content, '{hsk}', coalesce(to_jsonb(v.hsk), 'null'::jsonb))
from (values
${rows.join(",\n")}
) as v(slug, pos, hsk)
where d.deck_slug = v.slug and d.position = v.pos;
`
  )

  // 2. Mỗi cấp một migration
  for (let level = 1; level <= 6; level++) {
    const words = plan.items
      .filter((i) => i.level === level)
      .sort((a, b) => a.rank - b.rank)
      .map((i) => {
        const w = i.reuse ? plan.reused[i.key] : results[i.key]
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { language, ...content } = w
        return content
      })
    const deck = DECKS[level - 1]
    const slug = `zh-hsk${level}`
    const terms = `array[${words.map((w) => q(w.term)).join(",")}]::text[]`
    writeFileSync(
      `${MIGRATIONS}/2026121709000${level}_seed_hsk${level}.sql`,
      `-- Kho HSK ${level} (HSK 3.0, ${words.length} từ, từ thông dụng trước). Sinh bằng scripts/hsk/build-hsk.mts
insert into public.decks (slug, language, kind, title, emoji, color, description, position, terms)
values (${q(slug)}, 'zh', 'hsk', ${q(`HSK ${level}`)}, ${q(deck.emoji)}, ${q(deck.color)}, ${q(`${words.length} từ cấp ${level} theo chuẩn HSK 3.0. ${deck.desc}`)}, ${level - 1}, ${terms});
insert into public.deck_words (deck_slug, position, content)
select ${q(slug)}, (t.ord - 1)::int, t.e from jsonb_array_elements($deck$${JSON.stringify(words)}$deck$::jsonb) with ordinality as t(e, ord);
`
    )
    console.log(`${slug}: ${words.length} từ`)
  }
}

mkdirSync(CACHE, { recursive: true })
const step = process.argv[2]
if (step === "prepare") await prepare()
else if (step === "submit") await submit()
else if (step === "collect") await collect()
else if (step === "sql") sql()
else console.log("Dùng: prepare | submit | collect | sql")
