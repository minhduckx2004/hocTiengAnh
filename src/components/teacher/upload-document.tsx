"use client"

import { FileText, FileUp, GraduationCap, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { AnimatedShinyText } from "@/components/ui/animated-shiny-text"
import { Button } from "@/components/ui/button"
import { ShimmerButton } from "@/components/ui/shimmer-button"
import { cn } from "@/lib/utils"

const MAX_BYTES = 4 * 1024 * 1024
const ACCEPT = ".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"

const PHASES = [
  { after: 0, text: "Đang đọc tài liệu…" },
  { after: 6, text: "Giáo viên đang đọc kỹ từng phần…" },
  { after: 25, text: "Đang chia tài liệu thành các chương…" },
  { after: 60, text: "Tài liệu khá dài, sắp xong rồi…" },
]

function formatSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Tải tài liệu lên cho Giáo viên AI chia chương. */
export function UploadDocument({ docLimit }: { docLimit: number }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    if (startedAt === null) return
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [startedAt])

  function pick(f: File | undefined | null) {
    if (!f) return
    if (f.size > MAX_BYTES) return void toast.error("File lớn quá (tối đa 4 MB). Thử tách nhỏ hoặc nén PDF lại nhé.")
    setFile(f)
  }

  async function upload() {
    if (!file) return
    setStartedAt(Date.now())
    setElapsed(0)
    try {
      const body = new FormData()
      body.set("file", file)
      const res = await fetch("/api/teacher/documents", { method: "POST", body })
      const json = (await res.json().catch(() => ({}))) as { id?: string; chapters?: number; error?: string }
      if (!res.ok || !json.id) throw new Error(json.error ?? "Không xử lý được tài liệu, thử lại nhé.")
      toast.success(`Đã chia thành ${json.chapters} chương. Bắt đầu học thôi! 🎓`)
      router.push(`/teacher/${json.id}`)
      router.refresh()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không xử lý được tài liệu.")
      setStartedAt(null)
    }
  }

  if (startedAt !== null) {
    const phase = [...PHASES].reverse().find((p) => elapsed >= p.after) ?? PHASES[0]
    return (
      <div className="bg-card flex min-h-56 flex-col items-center justify-center rounded-3xl border p-8 text-center shadow-sm">
        <div className="bg-brand-gradient flex size-14 items-center justify-center rounded-2xl text-white shadow-lg shadow-violet-500/30">
          <GraduationCap className="size-7 animate-pulse" />
        </div>
        <AnimatedShinyText className="mt-4 text-base font-semibold">{phase.text}</AnimatedShinyText>
        <p className="text-muted-foreground mt-1 max-w-sm text-sm">
          “{file?.name}” · {elapsed}s. Thường mất 20–90 giây; cứ để trang này mở nhé.
        </p>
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
          "hover:border-primary/50 hover:bg-primary/5 flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition",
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
        {file ? (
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
              <span className="hidden sm:inline">Kéo thả tài liệu vào đây hoặc </span>
              <span className="text-primary">bấm để chọn file</span>
            </p>
            <p className="text-muted-foreground text-xs">Giáo trình, bài giảng, tài liệu ôn thi: PDF, Word (.docx), .txt · tối đa 4 MB</p>
          </>
        )}
      </label>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <ShimmerButton
          onClick={upload}
          disabled={!file}
          className="h-12 flex-1 text-base font-semibold disabled:opacity-50"
          background="linear-gradient(120deg, oklch(0.54 0.22 287), oklch(0.6 0.24 330))"
        >
          <GraduationCap className="mr-2 size-5" /> Nhờ giáo viên chia chương và giảng bài
        </ShimmerButton>
        {file && (
          <Button variant="ghost" onClick={() => setFile(null)}>
            <X /> Bỏ file
          </Button>
        )}
      </div>
      <p className="text-muted-foreground text-center text-xs">
        {docLimit > 0 ? `Mỗi ngày tải lên tối đa ${docLimit} tài liệu. ` : ""}Bài giảng và đề kiểm tra của mỗi chương được soạn khi bạn mở
        chương đó lần đầu, rồi lưu lại để học lại bao nhiêu lần cũng được.
      </p>
    </div>
  )
}
