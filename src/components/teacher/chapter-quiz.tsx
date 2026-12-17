"use client"

import confetti from "canvas-confetti"
import { Check, ClipboardCheck, RefreshCcw, RotateCcw, Sparkles, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { Markdown } from "@/components/teacher/markdown"
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { saveQuizAttempt } from "@/lib/actions/teacher"
import type { QuizQuestion } from "@/lib/teacher/types"
import { stripDiacritics } from "@/lib/text"
import { cn } from "@/lib/utils"

type Attempt = { id: string; score: number; correct: number; total: number; created_at: string }

const TYPE_LABEL: Record<QuizQuestion["type"], string> = { mcq: "Trắc nghiệm", true_false: "Đúng / Sai", short: "Trả lời ngắn" }

/** So đáp án tự luận ngắn: bỏ hoa/thường, dấu câu, khoảng trắng thừa và dấu tiếng Việt. */
function same(a: string, b: string) {
  const clean = (s: string) =>
    stripDiacritics(s.normalize("NFC").toLowerCase())
      .replace(/[.,!?;:"'“”‘’()[\]{}。，！？；：、（）]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
  return clean(a) !== "" && clean(a) === clean(b)
}

function isCorrect(q: QuizQuestion, given: string) {
  if (q.type === "short") return [q.answer, ...q.accepted].some((a) => same(a, given))
  return given === q.answer
}

/** Bài kiểm tra cuối chương: tạo một lần rồi làm lại bao nhiêu lần cũng được. */
export function ChapterQuiz({
  chapterId,
  initialQuiz,
  attempts,
}: {
  chapterId: string
  initialQuiz: QuizQuestion[] | null
  attempts: Attempt[]
}) {
  const router = useRouter()
  const [questions, setQuestions] = useState(initialQuiz)
  const [answers, setAnswers] = useState<Record<number, string>>({})
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState<false | "new" | "fresh">(false)
  const [saving, setSaving] = useState(false)

  async function load(fresh: boolean) {
    setLoading(fresh ? "fresh" : "new")
    try {
      const res = await fetch(`/api/teacher/chapters/${chapterId}/quiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fresh }),
      })
      const json = (await res.json().catch(() => ({}))) as { questions?: QuizQuestion[]; error?: string }
      if (!res.ok || !json.questions) throw new Error(json.error ?? "Không tạo được bài kiểm tra.")
      setQuestions(json.questions)
      setAnswers({})
      setSubmitted(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không tạo được bài kiểm tra.")
    } finally {
      setLoading(false)
    }
  }

  async function submit() {
    if (!questions) return
    const missing = questions.findIndex((_, i) => !answers[i]?.trim())
    if (missing >= 0) {
      toast.info(`Bạn chưa trả lời câu ${missing + 1}.`)
      document.getElementById(`q-${missing}`)?.scrollIntoView({ behavior: "smooth", block: "center" })
      return
    }
    setSubmitted(true)
    const graded = questions.map((q, i) => ({ given: answers[i] ?? "", correct: isCorrect(q, answers[i] ?? "") }))
    const correct = graded.filter((g) => g.correct).length
    if (correct / questions.length >= 0.8) confetti({ particleCount: 140, spread: 90, origin: { y: 0.6 } })
    window.scrollTo({ top: 0, behavior: "smooth" })
    setSaving(true)
    const res = await saveQuizAttempt(chapterId, graded)
    setSaving(false)
    if (!res.ok) toast.error(res.error)
    else router.refresh()
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-14 text-center">
        <div className="bg-brand-gradient flex size-14 items-center justify-center rounded-2xl text-white shadow-lg shadow-violet-500/30">
          <ClipboardCheck className="size-7 animate-pulse" />
        </div>
        <AnimatedShinyText className="mt-4 text-base font-semibold">Giáo viên đang ra đề {loading === "fresh" ? "mới " : ""}cho bạn…</AnimatedShinyText>
        <p className="text-muted-foreground mt-1 text-sm">Thường mất 30–90 giây.</p>
      </div>
    )
  }

  if (!questions) {
    return (
      <div className="space-y-3 py-8 text-center">
        <ClipboardCheck className="text-primary mx-auto size-9" />
        <p className="font-medium">Học xong rồi thì kiểm tra xem nhớ được bao nhiêu nhé!</p>
        <p className="text-muted-foreground mx-auto max-w-md text-sm">
          Khoảng 10 câu trắc nghiệm, đúng/sai và trả lời ngắn, có giải thích chi tiết sau khi nộp bài.
        </p>
        <Button size="lg" className="bg-brand-gradient mt-2 border-0 text-white" onClick={() => void load(false)}>
          <Sparkles /> Tạo bài kiểm tra
        </Button>
      </div>
    )
  }

  const correct = submitted ? questions.filter((q, i) => isCorrect(q, answers[i] ?? "")).length : 0
  const score = Math.round((correct / questions.length) * 100)

  return (
    <div className="space-y-4">
      {submitted && (
        <div
          className={cn(
            "flex flex-col items-center gap-2 rounded-2xl border p-6 text-center",
            score >= 80 ? "border-emerald-500/30 bg-emerald-500/8" : score >= 50 ? "border-amber-500/30 bg-amber-500/8" : "border-rose-500/30 bg-rose-500/8"
          )}
        >
          <p className="font-display text-5xl font-semibold tabular-nums">{score}%</p>
          <p className="text-sm">
            Đúng {correct}/{questions.length} câu.{" "}
            {score >= 80 ? "Xuất sắc, bạn nắm bài rất chắc! 🎉" : score >= 50 ? "Khá lắm, xem lại giải thích các câu sai nhé." : "Đọc lại bài giảng rồi làm lại nhé, bạn làm được mà!"}
          </p>
          <p className="text-muted-foreground text-xs">{saving ? "Đang lưu kết quả…" : "Đã lưu kết quả."}</p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Button
              variant="outline"
              onClick={() => {
                setAnswers({})
                setSubmitted(false)
              }}
            >
              <RotateCcw /> Làm lại
            </Button>
            <Button variant="ghost" onClick={() => void load(true)}>
              <RefreshCcw /> Đề mới
            </Button>
          </div>
        </div>
      )}

      <ol className="space-y-3">
        {questions.map((q, i) => {
          const given = answers[i] ?? ""
          const ok = submitted && isCorrect(q, given)
          return (
            <li
              key={i}
              id={`q-${i}`}
              className={cn(
                "bg-card scroll-mt-24 rounded-2xl border p-4 sm:p-5",
                submitted && (ok ? "border-emerald-500/40" : "border-rose-500/40")
              )}
            >
              <div className="mb-3 flex items-start gap-3">
                <span
                  className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-lg text-sm font-semibold tabular-nums",
                    !submitted ? "bg-muted" : ok ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"
                  )}
                >
                  {submitted ? ok ? <Check className="size-4" /> : <X className="size-4" /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-muted-foreground text-xs">{TYPE_LABEL[q.type]}</p>
                  <Markdown className="[&_p]:my-1">{q.question}</Markdown>
                </div>
              </div>

              {q.type === "short" ? (
                <Input
                  value={given}
                  disabled={submitted}
                  placeholder="Câu trả lời của bạn"
                  onChange={(e) => setAnswers((a) => ({ ...a, [i]: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                  className="h-11"
                />
              ) : (
                <div className={cn("grid gap-2", q.type === "true_false" ? "grid-cols-2" : "sm:grid-cols-2")}>
                  {q.options.map((option) => {
                    const chosen = given === option
                    const right = submitted && option === q.answer
                    const wrong = submitted && chosen && option !== q.answer
                    return (
                      <button
                        key={option}
                        type="button"
                        disabled={submitted}
                        onClick={() => setAnswers((a) => ({ ...a, [i]: option }))}
                        className={cn(
                          "rounded-xl border px-4 py-2.5 text-left text-sm transition",
                          !submitted && "hover:border-primary/50 hover:bg-primary/5",
                          chosen && !submitted && "border-primary bg-primary/10 font-medium",
                          right && "border-emerald-500 bg-emerald-500/10 font-medium",
                          wrong && "border-rose-500 bg-rose-500/10 line-through"
                        )}
                      >
                        {option}
                      </button>
                    )
                  })}
                </div>
              )}

              {submitted && (
                <div className="bg-muted/50 mt-3 rounded-xl px-4 py-1 text-sm">
                  {!ok && (
                    <p className="my-2">
                      Đáp án: <b>{q.answer}</b>
                      {q.type === "short" && given && <span className="text-muted-foreground"> · bạn trả lời: {given}</span>}
                    </p>
                  )}
                  <Markdown className="text-sm sm:text-sm [&_p]:my-2">{q.explanation}</Markdown>
                </div>
              )}
            </li>
          )
        })}
      </ol>

      {!submitted && (
        <Button size="lg" className="bg-brand-gradient h-12 w-full border-0 text-base text-white" onClick={() => void submit()}>
          <ClipboardCheck /> Nộp bài
        </Button>
      )}

      {attempts.length > 0 && (
        <div className="text-muted-foreground pt-2 text-sm">
          <p className="text-foreground mb-1 font-medium">Các lần làm trước</p>
          <ul className="flex flex-wrap gap-2">
            {attempts.map((a) => (
              <li key={a.id} className="bg-muted rounded-full px-3 py-1 text-xs tabular-nums">
                {a.score}% · {new Date(a.created_at).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
