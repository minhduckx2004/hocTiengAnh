"use client"

import { GraduationCap, RotateCcw } from "lucide-react"
import { useCallback, useEffect, useRef, useState } from "react"

import { Markdown } from "@/components/teacher/markdown"
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text"
import { Button } from "@/components/ui/button"
import { readTeacherStream } from "@/lib/teacher/types"

/** Bài giảng của một chương: đã lưu thì hiện ngay, chưa có thì nhờ AI soạn và hiện dần từng chữ. */
export function LessonView({ chapterId, initialLesson }: { chapterId: string; initialLesson: string | null }) {
  const [text, setText] = useState(initialLesson ?? "")
  const [status, setStatus] = useState<"streaming" | "done" | "error">(initialLesson ? "done" : "streaming")
  const [error, setError] = useState<string | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const started = useRef(false)

  const run = useCallback(async () => {
    setStatus("streaming")
    setError(null)
    setText("")
    setElapsed(0)
    let frame = 0
    let latest = ""
    const res = await fetch(`/api/teacher/chapters/${chapterId}/lesson`, { method: "POST" }).catch(() => null)
    if (!res) {
      setError("Mất kết nối mạng, thử lại nhé.")
      setStatus("error")
      return
    }
    const out = await readTeacherStream(res, (t) => {
      latest = t
      // Gom các mẩu chữ theo khung hình cho đỡ giật
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0
          setText(latest)
        })
      }
    })
    cancelAnimationFrame(frame)
    setText(out.text)
    if (out.error) {
      setError(out.error)
      setStatus("error")
    } else {
      setStatus("done")
    }
  }, [chapterId])

  useEffect(() => {
    if (initialLesson || started.current) return
    started.current = true
    // Gọi API rồi mới cập nhật state (không đặt state đồng bộ trong effect)
    void Promise.resolve().then(run)
  }, [initialLesson, run])

  useEffect(() => {
    if (status !== "streaming") return
    const startedAt = Date.now()
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [status])

  return (
    <div>
      {status === "streaming" && !text && (
        <div className="flex flex-col items-center justify-center py-14 text-center">
          <div className="bg-brand-gradient flex size-14 items-center justify-center rounded-2xl text-white shadow-lg shadow-violet-500/30">
            <GraduationCap className="size-7 animate-pulse" />
          </div>
          <AnimatedShinyText className="mt-4 text-base font-semibold">Giáo viên đang soạn bài cho bạn…</AnimatedShinyText>
          <p className="text-muted-foreground mt-1 max-w-sm text-sm">
            {elapsed}s · lần đầu mở chương sẽ mất khoảng 30 giây đến 2 phút, những lần sau mở ngay.
          </p>
        </div>
      )}

      {text && <Markdown>{text}</Markdown>}
      {status === "streaming" && text && <span className="ml-0.5 inline-block h-5 w-2 animate-pulse rounded-sm bg-violet-500 align-middle" />}

      {status === "error" && (
        <div className="border-destructive/30 bg-destructive/5 mt-4 flex flex-col items-center gap-3 rounded-2xl border p-6 text-center">
          <p className="text-sm">{error}</p>
          <Button variant="outline" onClick={() => void run()}>
            <RotateCcw /> Thử lại
          </Button>
        </div>
      )}
    </div>
  )
}
