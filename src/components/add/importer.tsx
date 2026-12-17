"use client"

import confetti from "canvas-confetti"
import { AnimatePresence, motion } from "motion/react"
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ClipboardPaste,
  Database,
  FileText,
  FolderPlus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useMemo, useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { FileExtractor, type ChapterSource, type Extraction } from "@/components/add/file-extractor"
import { FolderDialog } from "@/components/folders/folder-dialog"
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ShimmerButton } from "@/components/ui/shimmer-button"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { PosBadge } from "@/components/word/pos-badge"
import { WordBody } from "@/components/word/word-detail"
import { createFolder } from "@/lib/actions/folders"
import { saveWords } from "@/lib/actions/words"
import { readingOf, termFont } from "@/lib/lang"
import { parsePaste } from "@/lib/parse-paste"
import { normalize } from "@/lib/text"
import { partsOfSpeech, type EnrichedItem, type Folder, type Lang, type ParsedItem, type WordContent } from "@/lib/types"
import { posInfo } from "@/lib/ui"
import { cn } from "@/lib/utils"

const BATCH_SIZE = 8
const CONCURRENCY = 2
const NONE = "__none__"
const NEW_FOLDER = "__new__"

const SAMPLE = `abandon\ttừ bỏ
resilient\tkiên cường
take up\tbắt đầu (một sở thích)
bank\tbờ sông
in the long run\tvề lâu dài
mitigate\tgiảm nhẹ`

const SAMPLE_ZH = `学习\thọc tập
朋友\tbạn bè
打电话\tgọi điện thoại
认识\tquen biết
努力\tcố gắng
一路平安\tthượng lộ bình an`

const PLACEHOLDER = {
  en: "abandon\ttừ bỏ\nresilient - kiên cường\ntake up: bắt đầu (sở thích)\nmitigate\n\nCopy thẳng từ Excel, Google Sheets, Word, Notion… đều được.",
  zh: "学习\thọc tập\n朋友 - bạn bè\n认识 rènshi quen biết\n努力\n\nCopy thẳng từ Excel, Google Sheets, Word, Notion… đều được.\nCó thể kèm pinyin, giản thể hay phồn thể đều được.",
}

type Row = {
  key: string
  input: ParsedItem
  status: "pending" | "loading" | "done" | "error"
  item?: EnrichedItem
  error?: string
}

function minimalContent(input: ParsedItem, language: Lang): WordContent {
  return {
    language,
    pinyin: "",
    han_viet: "",
    traditional: "",
    measure_word: "",
    hsk: null,
    term: input.term,
    meaning_vi: input.hint,
    part_of_speech: "other",
    ipa_uk: "",
    ipa_us: "",
    audio_uk: null,
    audio_us: null,
    definition_en: "",
    cefr: null,
    examples: [],
    cloze: [],
    word_family: [],
    synonyms: [],
    antonyms: [],
    collocations: [],
    usage_note: "",
  }
}

function toContent(item: EnrichedItem): WordContent {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { key, source, duplicate, ...content } = item
  return content
}

export function Importer({
  folders,
  defaultFolderId,
  lang = "en",
  defaultMode = "paste",
  chapter = null,
}: {
  folders: Folder[]
  defaultFolderId: string | null
  lang?: Lang
  defaultMode?: "paste" | "file"
  /** Lọc từ khoá từ một chương của Giáo viên AI */
  chapter?: ChapterSource | null
}) {
  const router = useRouter()
  const [stage, setStage] = useState<"input" | "processing" | "review">("input")
  const [mode, setMode] = useState(defaultMode)
  const [text, setText] = useState("")
  // Từ khoá lọc từ file: nhớ câu gốc để lưu thành ghi chú của từ
  const [source, setSource] = useState<Omit<Extraction, "items"> | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [creatingTopic, startCreatingTopic] = useTransition()
  const [folderId, setFolderId] = useState<string | null>(defaultFolderId)
  const [rows, setRows] = useState<Row[]>([])
  const [expanded, setExpanded] = useState<string | null>(null)
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [saving, startSaving] = useTransition()
  const stopRef = useRef(false)

  const parsed = useMemo(() => parsePaste(text, lang), [text, lang])
  const done = rows.filter((r) => r.status === "done" || r.status === "error").length
  const okRows = rows.filter((r) => r.status === "done" && r.item)
  const failedRows = rows.filter((r) => r.status === "error")
  const duplicates = okRows.filter((r) => r.item?.duplicate)
  const fromCache = okRows.filter((r) => r.item?.source === "cache").length

  const updateRow = (key: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  const updateItem = (key: string, patch: Partial<EnrichedItem>) =>
    setRows((rs) => rs.map((r) => (r.key === key && r.item ? { ...r, item: { ...r.item, ...patch } } : r)))

  async function runBatches(targets: Row[]) {
    stopRef.current = false
    const batches: Row[][] = []
    for (let i = 0; i < targets.length; i += BATCH_SIZE) batches.push(targets.slice(i, i + BATCH_SIZE))
    let next = 0

    const worker = async () => {
      while (next < batches.length && !stopRef.current) {
        const batch = batches[next++]
        batch.forEach((r) => updateRow(r.key, { status: "loading", error: undefined }))
        try {
          const res = await fetch("/api/enrich", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ language: lang, items: batch.map((r) => r.input) }),
          })
          const json = await res.json().catch(() => ({}))
          if (!res.ok) {
            if (res.status === 429 || res.status === 401) stopRef.current = true
            throw new Error(json.error ?? "Có lỗi khi tra từ.")
          }
          const items = json.items as (EnrichedItem | null)[]
          batch.forEach((r, i) => {
            const item = items[i]
            updateRow(r.key, item ? { status: "done", item: { ...item, key: r.key } } : { status: "error", error: "AI bỏ sót từ này" })
          })
        } catch (e) {
          const message = e instanceof Error ? e.message : "Có lỗi khi tra từ."
          batch.forEach((r) => updateRow(r.key, { status: "error", error: message }))
          toast.error(message)
        }
      }
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, worker))
    // Những lô chưa chạy (do dừng giữa chừng) đánh dấu lỗi để thử lại
    setRows((rs) => rs.map((r) => (r.status === "pending" ? { ...r, status: "error", error: "Đã dừng" } : r)))
    setStage("review")
  }

  function start() {
    if (!parsed.length) return
    const initial = parsed.map((input, i) => ({ key: `${i}-${input.term}`, input, status: "pending" as const }))
    setRows(initial)
    setStage("processing")
    void runBatches(initial)
  }

  function retryFailed() {
    const failed = rows.filter((r) => r.status === "error")
    setStage("processing")
    void runBatches(failed)
  }

  function withNote(content: WordContent, inputTerm: string) {
    const note = notes[normalize(inputTerm)]
    return note ? { ...content, personal_note: note } : content
  }

  function onExtracted(result: Extraction) {
    const lines = result.items.map((it) => `${it.term}\t${it.hint}`).join("\n")
    setText((t) => (t.trim() ? `${t.trimEnd()}\n${lines}` : lines))
    setNotes((n) => {
      const next = { ...n }
      for (const it of result.items) {
        if (it.context) next[normalize(it.term)] = `Trong “${result.fileName}”: ${it.context}`.slice(0, 1000)
      }
      return next
    })
    setSource({ fileName: result.fileName, topic: result.topic, skipped: result.skipped })
    setMode("paste")
    toast.success(`Đã lọc ${result.items.length} từ khoá từ “${result.fileName}”`, {
      description: result.skipped ? `Bỏ qua ${result.skipped} từ bạn đã có trong sổ.` : undefined,
    })
  }

  function createTopicFolder() {
    if (!source?.topic) return
    startCreatingTopic(async () => {
      const res = await createFolder({ name: source.topic.slice(0, 60), emoji: "📝", color: "violet" })
      if (!res.ok) return void toast.error(res.error)
      setFolderId(res.data!.id)
      toast.success(`Đã tạo kho “${source.topic}”`)
    })
  }

  function save(withoutAi = false) {
    const items: WordContent[] = withoutAi
      ? parsed.map((input) => withNote(minimalContent(input, lang), input.term))
      : okRows.map((r) => withNote(toContent(r.item!), r.input.term))
    if (!items.length) return
    startSaving(async () => {
      const res = await saveWords(folderId, items)
      if (!res.ok) return void toast.error(res.error)
      confetti({ particleCount: 140, spread: 80, origin: { y: 0.7 }, colors: ["#8b5cf6", "#ec4899", "#f59e0b", "#10b981"] })
      toast.success(`Đã lưu ${items.length} từ vào sổ 🎉`)
      router.push(folderId ? `/folders/${folderId}` : "/library?filter=unsorted")
    })
  }

  const folderPicker = (
    <Select
      value={folderId ?? NONE}
      onValueChange={(v) => {
        if (v === NEW_FOLDER) setCreatingFolder(true)
        else setFolderId(v === NONE ? null : v)
      }}
    >
      <SelectTrigger className="h-11 w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>📥 Chưa phân loại</SelectItem>
        {folders.map((f) => (
          <SelectItem key={f.id} value={f.id}>
            {f.emoji} {f.name}
          </SelectItem>
        ))}
        <SelectSeparator />
        <SelectItem value={NEW_FOLDER}>
          <FolderPlus /> Tạo folder mới…
        </SelectItem>
      </SelectContent>
    </Select>
  )

  return (
    <>
      <AnimatePresence mode="wait">
        {stage === "input" && (
          <motion.div
            key="input"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="space-y-4"
          >
            <Tabs value={mode} onValueChange={(v) => setMode(v as typeof mode)}>
              <TabsList className="w-full sm:w-auto">
                <TabsTrigger value="paste" className="flex-1 sm:px-5">
                  <ClipboardPaste /> Dán bảng từ
                </TabsTrigger>
                <TabsTrigger value="file" className="flex-1 sm:px-5">
                  <FileText /> Từ file / đề thi
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
              {mode === "file" ? (
                <FileExtractor lang={lang} onExtracted={onExtracted} chapter={chapter} />
              ) : (
                <div className="bg-card rounded-3xl border p-2 shadow-sm">
                  {source && (
                    <div className="bg-primary/5 m-2 mb-1 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl px-4 py-3 text-sm">
                      <FileText className="text-primary size-4 shrink-0" />
                      <span className="min-w-0 flex-1">
                        Từ khoá lọc từ <b className="break-all">“{source.fileName}”</b>. Xoá bớt dòng không cần rồi bấm phân tích.
                      </span>
                      {source.topic && !folderId && (
                        <Button size="xs" variant="outline" disabled={creatingTopic} onClick={createTopicFolder}>
                          {creatingTopic ? <Spinner /> : <FolderPlus />} Lưu vào kho mới “{source.topic}”
                        </Button>
                      )}
                    </div>
                  )}
                  <div className="flex items-center justify-between px-4 pt-3 pb-2">
                    <span className="text-muted-foreground flex items-center gap-2 text-sm">
                      <ClipboardPaste className="size-4" /> Dán bảng từ vựng vào đây
                    </span>
                    {!text && (
                      <Button variant="ghost" size="xs" onClick={() => setText(lang === "zh" ? SAMPLE_ZH : SAMPLE)}>
                        Dùng thử ví dụ
                      </Button>
                    )}
                    {text && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => {
                          setText("")
                          setSource(null)
                          setNotes({})
                        }}
                      >
                        <X /> Xoá
                      </Button>
                    )}
                  </div>
                  <Textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    autoFocus
                    placeholder={PLACEHOLDER[lang]}
                    lang={lang === "zh" ? "zh-CN" : "en"}
                    className="min-h-60 resize-y rounded-2xl border-0 bg-transparent px-4 py-3 font-mono text-base leading-7 shadow-none focus-visible:ring-0 sm:min-h-[340px] sm:text-[15px]"
                  />
                </div>
              )}

              <div className="space-y-4">
                <div className="bg-card space-y-3 rounded-3xl border p-5">
                  <p className="text-sm font-medium">Lưu vào folder</p>
                  {folderPicker}
                </div>

                <div className="bg-card rounded-3xl border p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">Nhận diện được</p>
                    <span className="text-2xl font-semibold">{parsed.length} từ</span>
                  </div>
                  {parsed.length > 0 ? (
                    <ul className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-1 text-sm">
                      {parsed.slice(0, 50).map((p) => (
                        <li key={p.term} className="bg-muted/50 flex items-baseline gap-2 rounded-lg px-3 py-1.5">
                          <span className={cn("font-medium", lang === "zh" && "font-han text-base")}>{p.term}</span>
                          <span className="text-muted-foreground truncate">{p.hint || "— AI tự điền nghĩa"}</span>
                        </li>
                      ))}
                      {parsed.length > 50 && <li className="text-muted-foreground px-3 text-xs">…và {parsed.length - 50} từ nữa</li>}
                    </ul>
                  ) : (
                    <p className="text-muted-foreground mt-3 text-sm">
                      {lang === "zh" ? (
                        <>
                          Mỗi dòng một từ. Dạng <b className="font-han">汉字 | nghĩa</b>, <b className="font-han">汉字 pinyin nghĩa</b>,{" "}
                          <b className="font-han">汉字：nghĩa</b> hoặc chỉ có chữ Hán đều được.
                        </>
                      ) : (
                        <>
                          Mỗi dòng một từ. Dạng <b>từ | nghĩa</b>, <b>từ - nghĩa</b>, <b>từ: nghĩa</b> hoặc chỉ có từ đều được.
                        </>
                      )}
                    </p>
                  )}
                </div>

                <ShimmerButton
                  onClick={start}
                  disabled={!parsed.length}
                  className="h-12 w-full text-base font-semibold disabled:opacity-50"
                  background="linear-gradient(120deg, oklch(0.54 0.22 287), oklch(0.6 0.24 330))"
                >
                  <Wand2 className="mr-2 size-4" /> Phân tích {parsed.length > 0 ? `${parsed.length} từ` : ""} với AI
                </ShimmerButton>
                <Button variant="ghost" className="w-full" disabled={!parsed.length || saving} onClick={() => save(true)}>
                  {saving ? <Spinner /> : <Save />} Lưu nhanh, không dùng AI
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {stage === "processing" && (
          <motion.div
            key="processing"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="bg-card mx-auto max-w-2xl rounded-3xl border p-8 text-center shadow-sm"
          >
            <div className="bg-brand-gradient mx-auto flex size-16 items-center justify-center rounded-2xl text-white shadow-lg shadow-violet-500/30">
              <Sparkles className="size-7 animate-pulse" />
            </div>
            <AnimatedShinyText className="mt-5 text-lg font-semibold">
              AI đang tra từ {Math.min(done + 1, rows.length)}/{rows.length}…
            </AnimatedShinyText>
            <p className="text-muted-foreground mt-1 text-sm">
              {lang === "zh"
                ? "Pinyin, Hán Việt, HSK, ví dụ, từ liên quan, cụm từ thường gặp"
                : "Phiên âm, ví dụ, họ từ, đồng/trái nghĩa, collocation"}
            </p>
            <Progress value={(done / Math.max(rows.length, 1)) * 100} className="mx-auto mt-6 h-2 max-w-md" />
            <div className="mt-6 flex max-h-48 flex-wrap justify-center gap-1.5 overflow-y-auto">
              {rows.map((r) => (
                <span
                  key={r.key}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs transition-all",
                    r.status === "done" && "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
                    r.status === "loading" && "bg-primary/12 text-primary",
                    r.status === "pending" && "bg-muted text-muted-foreground",
                    r.status === "error" && "bg-destructive/10 text-destructive"
                  )}
                >
                  {r.status === "done" && <Check className="size-3" />}
                  {r.status === "loading" && <Spinner className="size-3" />}
                  {r.status === "error" && <X className="size-3" />}
                  <span className={cn(lang === "zh" && "font-han text-sm")}>{r.input.term}</span>
                </span>
              ))}
            </div>
            <Button variant="ghost" size="sm" className="mt-6" onClick={() => (stopRef.current = true)}>
              Dừng lại
            </Button>
          </motion.div>
        )}

        {stage === "review" && (
          <motion.div key="review" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setStage("input")}>
                <ArrowLeft /> Sửa danh sách
              </Button>
              <Badge variant="secondary" className="h-7 rounded-full px-3">
                <Check /> {okRows.length} từ sẵn sàng
              </Badge>
              {fromCache > 0 && (
                <Badge variant="outline" className="h-7 rounded-full px-3">
                  <Database /> {fromCache} lấy từ kho chung (không tốn AI)
                </Badge>
              )}
              {duplicates.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="border-amber-500/40 text-amber-700 dark:text-amber-300"
                  onClick={() => setRows((rs) => rs.filter((r) => !r.item?.duplicate))}
                >
                  <AlertTriangle /> Bỏ {duplicates.length} từ đã có trong sổ
                </Button>
              )}
              {failedRows.length > 0 && (
                <Button variant="outline" size="sm" onClick={retryFailed}>
                  <RotateCcw /> Thử lại {failedRows.length} từ lỗi
                </Button>
              )}
            </div>

            <div className="space-y-2.5">
              {rows.map((row, i) => (
                <motion.div
                  key={row.key}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i, 15) * 0.02 }}
                  className={cn("bg-card overflow-hidden rounded-2xl border", row.status === "error" && "border-destructive/30")}
                >
                  {row.status === "error" || !row.item ? (
                    <div className="flex items-center gap-3 px-4 py-3">
                      <X className="text-destructive size-4" />
                      <span className={cn("font-medium", lang === "zh" && "font-han")}>{row.input.term}</span>
                      <span className="text-destructive text-sm">{row.error}</span>
                      <Button variant="ghost" size="icon-sm" className="ml-auto" onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}>
                        <Trash2 />
                      </Button>
                    </div>
                  ) : (
                    <ReviewRow
                      item={row.item}
                      expanded={expanded === row.key}
                      onToggle={() => setExpanded((e) => (e === row.key ? null : row.key))}
                      onChange={(patch) => updateItem(row.key, patch)}
                      onRemove={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
                    />
                  )}
                </motion.div>
              ))}
            </div>

            <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 pt-4 md:bottom-4">
              <div className="card-glass mx-auto flex max-w-3xl flex-col items-stretch gap-3 rounded-2xl border p-3 shadow-2xl sm:flex-row sm:items-center">
                <div className="min-w-0 sm:max-w-64 sm:flex-1">{folderPicker}</div>
                <Button
                  size="lg"
                  className="bg-brand-gradient h-11 border-0 text-white shadow-lg shadow-violet-500/25 hover:opacity-95 sm:flex-1"
                  disabled={!okRows.length || saving}
                  onClick={() => save(false)}
                >
                  {saving ? <Spinner /> : <Save />} Lưu {okRows.length} từ vào sổ
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {creatingFolder && (
        <FolderDialog
          open={creatingFolder}
          onOpenChange={setCreatingFolder}
          folders={folders}
          onCreated={(id) => setFolderId(id)}
        />
      )}
    </>
  )
}

function ReviewRow({
  item,
  expanded,
  onToggle,
  onChange,
  onRemove,
}: {
  item: EnrichedItem
  expanded: boolean
  onToggle: () => void
  onChange: (patch: Partial<EnrichedItem>) => void
  onRemove: () => void
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 p-3 sm:flex-nowrap sm:p-2 sm:pl-4">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:w-56 sm:flex-none sm:shrink-0">
          <Input
            value={item.term}
            onChange={(e) => onChange({ term: e.target.value })}
            className={cn(
              termFont(item.language),
              "h-9 border-transparent bg-transparent px-2 text-lg font-semibold shadow-none hover:border-input focus-visible:border-input"
            )}
            aria-label="Từ"
          />
        </div>
        <Select value={item.part_of_speech} onValueChange={(v) => onChange({ part_of_speech: v })}>
          <SelectTrigger size="sm" className="w-auto border-transparent shadow-none hover:border-input sm:w-[5.5rem] sm:justify-between" aria-label="Loại từ">
            <PosBadge pos={item.part_of_speech} short className="h-5 px-2 text-[11px]" />
          </SelectTrigger>
          <SelectContent>
            {partsOfSpeech(item.language).map((p) => (
              <SelectItem key={p} value={p}>
                {posInfo(p).vi}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span
          className={cn(
            "text-muted-foreground w-auto shrink-0 truncate text-sm md:w-36",
            item.language === "zh" ? "pinyin" : "ipa hidden md:inline"
          )}
        >
          {readingOf(item)}
        </span>
        <Input
          value={item.meaning_vi}
          onChange={(e) => onChange({ meaning_vi: e.target.value })}
          className="h-9 min-w-0 grow basis-full border-transparent bg-transparent shadow-none hover:border-input focus-visible:border-input sm:basis-0"
          aria-label="Nghĩa"
        />
        <div className="flex basis-full items-center gap-1 sm:basis-auto">
          {item.duplicate && (
            <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-300" title="Từ này đã có trong sổ">
              <AlertTriangle /> {item.duplicate.folderName ? `có ở ${item.duplicate.folderName}` : "đã có"}
            </Badge>
          )}
          <Button variant="ghost" size="sm" onClick={onToggle} aria-expanded={expanded}>
            Chi tiết <ChevronDown className={cn("transition-transform", expanded && "rotate-180")} />
          </Button>
          <Button variant="ghost" size="icon-sm" onClick={onRemove} aria-label="Bỏ từ này">
            <Trash2 />
          </Button>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-muted/30 border-t p-5">
              {item.definition_en && <p className="text-muted-foreground mb-5 text-sm">{item.definition_en}</p>}
              <WordBody word={item} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
