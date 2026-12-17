"use client"

import { ArrowUp, GraduationCap, Trash2 } from "lucide-react"
import { useEffect, useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { Markdown } from "@/components/teacher/markdown"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import { clearChapterChat } from "@/lib/actions/teacher"
import { readTeacherStream, type TeacherMessage } from "@/lib/teacher/types"
import { cn } from "@/lib/utils"

const SUGGESTIONS = [
  "Giải thích lại phần khó nhất bằng ví dụ khác giúp mình",
  "Cho mình 3 bài tập luyện thêm kèm đáp án",
  "Tóm tắt chương này trong 5 ý để mình ghi nhớ",
]

type Msg = Pick<TeacherMessage, "role" | "content"> & { key: string }

/** Hỏi thêm Giáo viên AI về chương đang học. */
export function ChapterChat({
  chapterId,
  initialMessages,
  chatLimit,
}: {
  chapterId: string
  initialMessages: TeacherMessage[]
  chatLimit: number
}) {
  const [messages, setMessages] = useState<Msg[]>(() => initialMessages.map((m) => ({ ...m, key: String(m.id) })))
  const [input, setInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [clearing, startClearing] = useTransition()
  const bottomRef = useRef<HTMLDivElement>(null)
  const seq = useRef(0)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
  }, [messages.length])

  async function ask(question: string) {
    const q = question.trim()
    if (!q || busy) return
    setBusy(true)
    setInput("")
    seq.current += 1
    const id = String(seq.current)
    setMessages((m) => [...m, { key: `u${id}`, role: "user", content: q }, { key: `a${id}`, role: "assistant", content: "" }])

    const res = await fetch(`/api/teacher/chapters/${chapterId}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q }),
    }).catch(() => null)
    const out = res
      ? await readTeacherStream(res, (text) =>
          setMessages((m) => m.map((msg) => (msg.key === `a${id}` ? { ...msg, content: text } : msg)))
        )
      : { text: "", error: "Mất kết nối mạng, thử lại nhé." }

    if (out.error) {
      toast.error(out.error)
      setMessages((m) => m.filter((msg) => msg.key !== `a${id}` && msg.key !== `u${id}`))
      setInput(q)
    } else {
      setMessages((m) => m.map((msg) => (msg.key === `a${id}` ? { ...msg, content: out.text } : msg)))
    }
    setBusy(false)
  }

  return (
    <div className="space-y-4">
      {messages.length === 0 ? (
        <div className="space-y-3 py-6 text-center">
          <GraduationCap className="text-primary mx-auto size-9" />
          <p className="font-medium">Chỗ nào chưa hiểu cứ hỏi nhé!</p>
          <p className="text-muted-foreground mx-auto max-w-md text-sm">
            Giáo viên nắm nội dung chương và bài giảng ở trên, sẽ giải thích lại, cho thêm ví dụ hoặc bài tập theo ý bạn.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {SUGGESTIONS.map((s) => (
              <Button key={s} variant="outline" size="sm" className="h-auto rounded-full py-1.5 whitespace-normal" onClick={() => void ask(s)}>
                {s}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((m) =>
            m.role === "user" ? (
              <div key={m.key} className="flex justify-end">
                <p className="bg-primary text-primary-foreground max-w-[85%] rounded-2xl rounded-br-md px-4 py-2.5 whitespace-pre-wrap">{m.content}</p>
              </div>
            ) : (
              <div key={m.key} className="flex gap-3">
                <span className="bg-brand-gradient mt-1 flex size-8 shrink-0 items-center justify-center rounded-xl text-white">
                  <GraduationCap className="size-4" />
                </span>
                <div className="bg-card min-w-0 flex-1 rounded-2xl rounded-tl-md border px-4 py-1">
                  {m.content ? (
                    <Markdown>{m.content}</Markdown>
                  ) : (
                    <p className="text-muted-foreground flex items-center gap-2 py-2.5 text-sm">
                      <Spinner /> Giáo viên đang suy nghĩ…
                    </p>
                  )}
                </div>
              </div>
            )
          )}
          <div ref={bottomRef} />
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          void ask(input)
        }}
        className="bg-card focus-within:ring-ring/40 sticky bottom-20 flex items-end gap-2 rounded-2xl border p-2 shadow-sm focus-within:ring-2 md:bottom-4"
      >
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              void ask(input)
            }
          }}
          placeholder="Hỏi giáo viên về chương này…"
          maxLength={2000}
          rows={1}
          className="max-h-40 min-h-10 flex-1 resize-none border-0 bg-transparent shadow-none focus-visible:ring-0"
        />
        <Button type="submit" size="icon" className="bg-brand-gradient shrink-0 rounded-xl border-0 text-white" disabled={busy || !input.trim()} aria-label="Gửi">
          {busy ? <Spinner /> : <ArrowUp />}
        </Button>
      </form>
      <div className={cn("text-muted-foreground flex items-center justify-between gap-2 text-xs")}>
        <span>{chatLimit > 0 ? `Mỗi ngày hỏi được tối đa ${chatLimit} câu.` : ""} Enter để gửi, Shift+Enter xuống dòng.</span>
        {messages.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            disabled={busy || clearing}
            onClick={() =>
              startClearing(async () => {
                const res = await clearChapterChat(chapterId)
                if (!res.ok) return void toast.error(res.error)
                setMessages([])
              })
            }
          >
            <Trash2 className="size-3.5" /> Xoá cuộc trò chuyện
          </Button>
        )}
      </div>
    </div>
  )
}
