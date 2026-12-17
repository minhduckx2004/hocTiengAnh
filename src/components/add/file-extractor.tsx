"use client"

import { FileText, FileUp, GraduationCap, Sparkles, X } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { AnimatedShinyText } from "@/components/ui/animated-shiny-text"
import { Button } from "@/components/ui/button"
import { ShimmerButton } from "@/components/ui/shimmer-button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { Lang } from "@/lib/types"
import { cn } from "@/lib/utils"

const MAX_BYTES = 4 * 1024 * 1024
const ACCEPT = ".pdf,.docx,.txt,.md,.jpg,.jpeg,.png,.webp,application/pdf,image/*"
const COUNTS = ["10", "20", "30", "50"]

export type Extraction = {
  fileName: string
  topic: string
  items: { term: string; hint: string; context: string }[]
  skipped: number
}

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Một chương của Giáo viên AI dùng làm nguồn lọc từ khoá thay cho file. */
export type ChapterSource = { id: string; title: string; documentTitle: string }

/** Tải đề thi / tài liệu lên (hoặc lấy một chương đang học) để AI lọc ra từ khoá đáng học. */
export function FileExtractor({
  lang,
  onExtracted,
  chapter: initialChapter = null,
}: {
  lang: Lang
  onExtracted: (result: Extraction) => void
  chapter?: ChapterSource | null
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [chapter, setChapter] = useState(initialChapter)
  const sourceName = chapter ? chapter.title : file?.name
  const [count, setCount] = useState("20")
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(false)

  function pick(f: File | undefined | null) {
    if (!f) return
    if (f.size > MAX_BYTES) return void toast.error("File lớn quá (tối đa 4 MB). Thử tách nhỏ hoặc nén PDF lại nhé.")
    setFile(f)
    setChapter(null)
  }

  async function run() {
    if (!file && !chapter) return
    setLoading(true)
    try {
      const body = new FormData()
      if (chapter) body.set("chapter", chapter.id)
      else if (file) body.set("file", file)
      body.set("language", lang)
      body.set("count", count)
      const res = await fetch("/api/extract", { method: "POST", body })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error ?? "Không lọc được từ khoá.")
      const items = (json.items ?? []) as Extraction["items"]
      if (!items.length) {
        toast.info(
          json.skipped
            ? `Các từ khoá quan trọng trong file bạn đều đã có trong sổ rồi (${json.skipped} từ).`
            : `Không tìm thấy từ ${lang === "zh" ? "tiếng Trung" : "tiếng Anh"} nào đáng học trong file này.`
        )
        return
      }
      onExtracted({
        fileName: chapter ? `${chapter.documentTitle} · ${chapter.title}` : file!.name,
        topic: json.topic ?? "",
        items,
        skipped: json.skipped ?? 0,
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không lọc được từ khoá.")
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="bg-card flex min-h-60 flex-col items-center justify-center rounded-3xl border p-8 text-center shadow-sm sm:min-h-[340px]">
        <div className="bg-brand-gradient flex size-14 items-center justify-center rounded-2xl text-white shadow-lg shadow-violet-500/30">
          <Sparkles className="size-6 animate-pulse" />
        </div>
        <AnimatedShinyText className="mt-4 text-base font-semibold">AI đang đọc “{sourceName}”…</AnimatedShinyText>
        <p className="text-muted-foreground mt-1 text-sm">Lọc {count} từ khoá quan trọng nhất, thường mất 10–40 giây.</p>
      </div>
    )
  }

  return (
    <div className="bg-card space-y-4 rounded-3xl border p-4 shadow-sm sm:p-5">
      <label
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          pick(e.dataTransfer.files?.[0])
        }}
        className={cn(
          "hover:border-primary/50 hover:bg-primary/5 flex min-h-44 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition sm:min-h-56",
          dragging && "border-primary bg-primary/5"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          onChange={(e) => {
            pick(e.target.files?.[0])
            e.target.value = ""
          }}
        />
        {chapter ? (
          <>
            <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-2xl">
              <GraduationCap className="size-6" />
            </span>
            <p className="max-w-full font-medium">{chapter.title}</p>
            <p className="text-muted-foreground text-xs">Chương trong “{chapter.documentTitle}” · bấm để chọn file khác</p>
          </>
        ) : file ? (
          <>
            <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-2xl">
              <FileText className="size-6" />
            </span>
            <p className="max-w-full truncate font-medium">{file.name}</p>
            <p className="text-muted-foreground text-xs">{formatSize(file.size)} · bấm để chọn file khác</p>
          </>
        ) : (
          <>
            <span className="bg-muted flex size-12 items-center justify-center rounded-2xl">
              <FileUp className="text-muted-foreground size-6" />
            </span>
            <p className="font-medium">
              <span className="hidden sm:inline">Kéo thả file vào đây hoặc </span>
              <span className="text-primary">bấm để chọn file</span>
            </p>
            <p className="text-muted-foreground text-xs">Đề thi, bài đọc, tài liệu: PDF, Word (.docx), ảnh chụp đề, .txt · tối đa 4 MB</p>
          </>
        )}
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Lọc</span>
          <ToggleGroup type="single" value={count} onValueChange={(v) => v && setCount(v)} variant="outline" size="sm">
            {COUNTS.map((c) => (
              <ToggleGroupItem key={c} value={c} className="px-3 tabular-nums">
                {c}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <span className="text-muted-foreground">từ khoá</span>
        </div>
        {(file || chapter) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setFile(null)
              setChapter(null)
            }}
          >
            <X /> {chapter ? "Bỏ chương" : "Bỏ file"}
          </Button>
        )}
      </div>

      <ShimmerButton
        onClick={run}
        disabled={!file && !chapter}
        className="h-12 w-full text-base font-semibold disabled:opacity-50"
        background="linear-gradient(120deg, oklch(0.54 0.22 287), oklch(0.6 0.24 330))"
      >
        <Sparkles className="mr-2 size-4" /> Lọc từ khoá quan trọng
      </ShimmerButton>
      <p className="text-muted-foreground text-center text-xs">
        AI bỏ qua từ quá cơ bản và những từ bạn đã có trong sổ. Bạn xem lại danh sách trước khi tra chi tiết.
      </p>
    </div>
  )
}
