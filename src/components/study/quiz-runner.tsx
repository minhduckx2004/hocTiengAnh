"use client"

import confetti from "canvas-confetti"
import { AnimatePresence, motion } from "motion/react"
import {
  ArrowRight,
  BookOpenText,
  Check,
  CornerDownLeft,
  Lightbulb,
  ListChecks,
  PenLine,
  RotateCcw,
  Shuffle,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Input } from "@/components/ui/input"
import { Kbd } from "@/components/ui/kbd"
import { Progress } from "@/components/ui/progress"
import { PosBadge } from "@/components/word/pos-badge"
import { Pronunciation } from "@/components/word/pronunciation"
import { SpeakButton } from "@/components/word/speak-button"
import { recordQuizResults, refreshAfterStudy } from "@/lib/actions/study"
import { termFont } from "@/lib/lang"
import { buildQuiz, checkMeaning, checkSpelling, hintFor, type Question, type QuizConfigMode, type QuizWord } from "@/lib/quiz"
import { accentOf, speak } from "@/lib/speech"
import type { Lang } from "@/lib/types"
import { cn } from "@/lib/utils"

type Answer = { question: Question; correct: boolean; given: string }

const MODES: { value: QuizConfigMode; title: string; desc: string; icon: typeof PenLine }[] = [
  { value: "meaning-to-word", title: "Nghĩa → Từ", desc: "Cho nghĩa, viết từ tiếng Anh", icon: PenLine },
  { value: "word-to-meaning", title: "Từ → Nghĩa", desc: "Cho từ, viết nghĩa tiếng Việt", icon: BookOpenText },
  { value: "cloze", title: "Điền chỗ trống", desc: "Chọn từ đúng trong 4 đáp án", icon: ListChecks },
  { value: "mixed", title: "Trộn cả 3", desc: "Xen kẽ các dạng cho đỡ chán", icon: Shuffle },
]
const MODES_ZH: typeof MODES = [{ ...MODES[0], desc: "Cho nghĩa, viết chữ Hán hoặc pinyin" }, ...MODES.slice(1)]
const COUNTS = [10, 20, 30]

export function QuizRunner({ words, lang = "en" }: { words: QuizWord[]; lang?: Lang }) {
  const modes = lang === "zh" ? MODES_ZH : MODES
  const [mode, setMode] = useState<QuizConfigMode>("mixed")
  const [count, setCount] = useState(10)
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [answers, setAnswers] = useState<Answer[]>([])

  const start = (pool = words, m = mode, n = count) => {
    setAnswers([])
    setQuestions(buildQuiz(pool, m, Math.min(n, pool.length)))
  }

  if (words.length === 0) {
    return (
      <Empty className="bg-card rounded-3xl border py-20">
        <EmptyHeader>
          <EmptyMedia variant="icon">📝</EmptyMedia>
          <EmptyTitle>Chưa có từ để làm quiz</EmptyTitle>
          <EmptyDescription>Thêm vài từ vào sổ (hoặc chọn phạm vi khác) rồi quay lại nhé.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  if (!questions) {
    return (
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mx-auto max-w-3xl space-y-6">
        <div className="grid gap-3 sm:grid-cols-2">
          {modes.map(({ value, title, desc, icon: Icon }) => {
            const disabled = value === "cloze" && words.length < 4
            return (
              <button
                key={value}
                disabled={disabled}
                onClick={() => setMode(value)}
                className={cn(
                  "bg-card flex items-start gap-4 rounded-2xl border p-5 text-left transition hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-50",
                  mode === value ? "border-primary ring-primary/25 shadow-lg shadow-violet-500/10 ring-2" : "hover:border-primary/30"
                )}
              >
                <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", mode === value ? "bg-brand-gradient text-white" : "bg-muted")}>
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="text-muted-foreground mt-0.5 block text-sm">
                    {disabled ? "Cần ít nhất 4 từ trong phạm vi" : desc}
                  </span>
                </span>
              </button>
            )
          })}
        </div>

        <div className="bg-card flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center">
          <span className="text-sm font-medium">Số câu</span>
          <div className="flex flex-wrap gap-2">
            {COUNTS.map((n) => (
              <button
                key={n}
                onClick={() => setCount(n)}
                disabled={n > words.length && n !== COUNTS[0]}
                className={cn(
                  "h-10 min-w-14 rounded-full border px-4 text-sm transition disabled:opacity-40",
                  count === n ? "bg-foreground text-background border-foreground" : "hover:bg-muted"
                )}
              >
                {n}
              </button>
            ))}
            <button
              onClick={() => setCount(words.length)}
              className={cn(
                "h-10 rounded-full border px-4 text-sm transition",
                count === words.length && !COUNTS.includes(count) ? "bg-foreground text-background border-foreground" : "hover:bg-muted"
              )}
            >
              Tất cả ({words.length})
            </button>
          </div>
          <Button size="lg" className="bg-brand-gradient h-12 border-0 text-white shadow-lg shadow-violet-500/25 hover:opacity-95 sm:ml-auto" onClick={() => start()}>
            Bắt đầu <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
      </motion.div>
    )
  }

  const finished = answers.length >= questions.length
  if (finished) {
    return (
      <QuizResults
        answers={answers}
        onRetryWrong={() => {
          const wrongWords = answers.filter((a) => !a.correct).map((a) => a.question.word)
          start(wrongWords.length >= 4 ? wrongWords : words, mode, wrongWords.length)
        }}
        onNew={() => setQuestions(null)}
      />
    )
  }

  const question = questions[answers.length]
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon-sm" onClick={() => setQuestions(null)} aria-label="Thoát quiz">
          <X />
        </Button>
        <Progress value={(answers.length / questions.length) * 100} className="h-2 flex-1" />
        <span className="text-muted-foreground text-sm tabular-nums">
          {answers.length + 1}/{questions.length}
        </span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={question.id}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          <QuestionCard
            question={question}
            onDone={(correct, given) => {
              const next = [...answers, { question, correct, given }]
              setAnswers(next)
              if (next.length >= questions.length) {
                void recordQuizResults(
                  next.map((a) => ({ word_id: a.question.word.id, mode: a.question.mode, correct: a.correct }))
                ).then((r) => {
                  if (!r.ok) toast.error(r.error)
                  else void refreshAfterStudy()
                })
              }
            }}
          />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

type Verdict = { state: "correct" | "close" | "wrong" | "self"; given: string }

function QuestionCard({ question, onDone }: { question: Question; onDone: (correct: boolean, given: string) => void }) {
  const [value, setValue] = useState("")
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [choice, setChoice] = useState<string | null>(null)
  const [showHint, setShowHint] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const { word } = question
  const zh = word.language === "zh"
  const accent = accentOf(word.language)

  useEffect(() => {
    inputRef.current?.focus()
    if (question.mode === "word-to-meaning") speak(word.term, accent, word.audio_uk)
  }, [question, word, accent])

  const submit = useCallback(() => {
    if (verdict) return
    if (question.mode === "meaning-to-word") {
      const v = checkSpelling(value, word)
      setVerdict({ state: v, given: value })
      speak(word.term, accent, word.audio_uk)
    } else if (question.mode === "word-to-meaning") {
      setVerdict({ state: checkMeaning(value, word.meaning_vi) ? "correct" : "self", given: value })
    }
  }, [question.mode, value, verdict, word, accent])

  const pick = useCallback(
    (option: QuizWord) => {
      if (choice) return
      setChoice(option.id)
      const correct = option.id === word.id
      setVerdict({ state: correct ? "correct" : "wrong", given: option.term })
    },
    [choice, word.id]
  )

  const isCorrect = verdict?.state === "correct"
  const next = useCallback(
    (override?: boolean) => {
      if (!verdict) return
      onDone(override ?? isCorrect, verdict.given)
    },
    [isCorrect, onDone, verdict]
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (question.mode === "cloze" && !choice && ["1", "2", "3", "4"].includes(e.key)) {
        const opt = question.options[Number(e.key) - 1]
        if (opt) pick(opt)
      } else if (e.key === "Enter" && verdict && verdict.state !== "self") {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [question, choice, pick, verdict, next])

  const tone =
    verdict?.state === "correct"
      ? "border-emerald-500/40 bg-emerald-500/8"
      : verdict?.state === "close"
        ? "border-amber-500/40 bg-amber-500/8"
        : verdict?.state === "wrong"
          ? "border-rose-500/40 bg-rose-500/8"
          : "border-primary/30 bg-primary/5"

  return (
    <div className="space-y-4">
      <div className="bg-card relative overflow-hidden rounded-[2rem] border p-6 shadow-sm sm:p-10">
        <div className="bg-brand-gradient absolute inset-x-0 top-0 h-1.5 opacity-80" />
        <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          {question.mode === "meaning-to-word" && (zh ? "Viết từ tiếng Trung (chữ Hán hoặc pinyin)" : "Viết từ tiếng Anh")}
          {question.mode === "word-to-meaning" && "Từ này nghĩa là gì?"}
          {question.mode === "cloze" && "Chọn từ điền vào chỗ trống"}
        </p>

        {question.mode === "meaning-to-word" && (
          <div className="mt-4">
            <PosBadge pos={word.part_of_speech} />
            <p className="mt-3 text-3xl font-semibold sm:text-4xl">{word.meaning_vi}</p>
            {word.definition_en && <p className="text-muted-foreground mt-2">{word.definition_en}</p>}
            {showHint && <p className="text-primary mt-4 font-mono text-xl tracking-widest">{hintFor(word)}</p>}
          </div>
        )}

        {question.mode === "word-to-meaning" && (
          <div className="mt-4">
            <PosBadge pos={word.part_of_speech} />
            <p className={cn(termFont(word.language), "mt-3 font-semibold", zh ? "text-6xl" : "text-5xl tracking-tight")}>{word.term}</p>
            <Pronunciation word={word} compact className="mt-3" />
          </div>
        )}

        {question.mode === "cloze" && (
          <div className="mt-5">
            <p className={cn("text-xl leading-relaxed sm:text-2xl", zh && "font-han text-2xl leading-loose sm:text-3xl")}>
              {question.cloze.sentence.split("____").map((part, i, arr) => (
                <span key={i}>
                  {part}
                  {i < arr.length - 1 && (
                    <span
                      className={cn(
                        "mx-1 inline-block min-w-24 rounded-lg border-b-2 px-2 text-center font-semibold",
                        verdict ? (isCorrect ? "border-emerald-500 text-emerald-600 dark:text-emerald-300" : "border-rose-500 text-rose-600 dark:text-rose-300") : "border-primary/50 border-dashed"
                      )}
                    >
                      {verdict ? question.cloze.answer : " "}
                    </span>
                  )}
                </span>
              ))}
            </p>
            {verdict && <p className="text-muted-foreground mt-3">{question.cloze.vi}</p>}
          </div>
        )}
      </div>

      {/* Ô trả lời */}
      {question.mode !== "cloze" && !verdict && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="flex gap-2"
        >
          <Input
            ref={inputRef}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={
              question.mode === "meaning-to-word" ? (zh ? "Gõ chữ Hán hoặc pinyin…" : "Gõ từ tiếng Anh…") : "Gõ nghĩa tiếng Việt…"
            }
            className={cn("h-14 rounded-2xl px-5 text-lg", zh && question.mode === "meaning-to-word" && "font-han")}
            lang={zh && question.mode === "meaning-to-word" ? "zh-CN" : undefined}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
          />
          {question.mode === "meaning-to-word" && (
            <Button type="button" variant="outline" className="h-14 rounded-2xl" onClick={() => setShowHint(true)} disabled={showHint} aria-label="Gợi ý">
              <Lightbulb />
            </Button>
          )}
          <Button type="submit" className="h-14 rounded-2xl px-6">
            Kiểm tra
          </Button>
        </form>
      )}

      {question.mode === "cloze" && (
        <div className="grid gap-2 sm:grid-cols-2">
          {question.options.map((opt, i) => {
            const isAnswer = opt.id === word.id
            const isPicked = choice === opt.id
            return (
              <button
                key={opt.id}
                onClick={() => pick(opt)}
                disabled={!!choice}
                className={cn(
                  "bg-card flex min-h-14 items-center gap-3 rounded-2xl border px-4 py-3 text-left text-lg transition active:scale-[0.98]",
                  !choice && "hover:border-primary/40 hover:bg-primary/5",
                  choice && isAnswer && "border-emerald-500 bg-emerald-500/10",
                  choice && isPicked && !isAnswer && "border-rose-500 bg-rose-500/10",
                  choice && !isAnswer && !isPicked && "opacity-50"
                )}
              >
                <Kbd className="hidden sm:inline-flex">{i + 1}</Kbd>
                <span className={cn("font-medium", zh && "font-han text-xl")}>{opt.term}</span>
                {zh && choice && opt.pinyin && <span className="pinyin text-muted-foreground text-sm">{opt.pinyin}</span>}
                {choice && isAnswer && <Check className="ml-auto size-5 text-emerald-600" />}
                {choice && isPicked && !isAnswer && <X className="ml-auto size-5 text-rose-600" />}
              </button>
            )
          })}
        </div>
      )}

      {/* Phản hồi */}
      {verdict && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("rounded-2xl border p-5", tone)}>
          {verdict.state === "self" ? (
            <div className="space-y-4">
              <div>
                <p className="text-muted-foreground text-sm">Bạn trả lời: <b className="text-foreground">{verdict.given || "(bỏ trống)"}</b></p>
                <p className="mt-1 text-xl font-semibold">Đáp án: {word.meaning_vi}</p>
              </div>
              <p className="text-sm">Bạn tự chấm nhé, có đúng ý không?</p>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" className="h-12 border-rose-500/30 text-rose-700 dark:text-rose-300" onClick={() => next(false)}>
                  <ThumbsDown /> Sai rồi
                </Button>
                <Button className="h-12 bg-emerald-600 text-white hover:bg-emerald-600/90" onClick={() => next(true)}>
                  <ThumbsUp /> Đúng ý
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-lg font-semibold">
                  {verdict.state === "correct" && "Chính xác! 🎯"}
                  {verdict.state === "close" && (zh ? "Gần đúng — để ý từng chữ nhé ✍️" : "Gần đúng — để ý chính tả nhé ✍️")}
                  {verdict.state === "wrong" && "Chưa đúng rồi"}
                </p>
                {question.mode !== "word-to-meaning" && verdict.state !== "correct" && (
                  <p className="mt-1">
                    Đáp án: <span className={cn(termFont(word.language), "text-xl font-semibold")}>{word.term}</span>
                    {zh && word.pinyin && <span className="pinyin text-muted-foreground ml-2">{word.pinyin}</span>}
                    {verdict.given && question.mode === "meaning-to-word" && (
                      <span className="text-muted-foreground"> (bạn viết: {verdict.given})</span>
                    )}
                  </p>
                )}
                {/* Tiếng Trung: gõ pinyin đúng vẫn cho xem lại mặt chữ */}
                {zh && question.mode === "meaning-to-word" && verdict.state === "correct" && (
                  <p className="mt-1">
                    <span className="font-han text-2xl font-semibold">{word.term}</span>
                    {word.pinyin && <span className="pinyin text-muted-foreground ml-2">{word.pinyin}</span>}
                  </p>
                )}
                {question.mode === "word-to-meaning" && <p className="mt-1">{word.meaning_vi}</p>}
                {question.mode !== "meaning-to-word" && (
                  <p className="text-muted-foreground mt-1 text-sm">
                    <span className={cn(zh && "font-han")}>{word.term}</span>
                    {zh && word.pinyin && <span className="pinyin"> ({word.pinyin})</span>} — {word.meaning_vi}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                {verdict.state !== "correct" && question.mode === "meaning-to-word" && (
                  <Button variant="ghost" onClick={() => next(true)}>
                    Tính là đúng
                  </Button>
                )}
                <Button onClick={() => next()} className="h-11 px-5">
                  Tiếp <CornerDownLeft data-icon="inline-end" className="hidden sm:inline" />
                </Button>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  )
}

function QuizResults({ answers, onRetryWrong, onNew }: { answers: Answer[]; onRetryWrong: () => void; onNew: () => void }) {
  const correct = answers.filter((a) => a.correct).length
  const pct = Math.round((correct / answers.length) * 100)
  const wrong = useMemo(() => answers.filter((a) => !a.correct), [answers])
  const fired = useRef(false)

  useEffect(() => {
    if (pct >= 80 && !fired.current) {
      fired.current = true
      confetti({ particleCount: 180, spread: 100, origin: { y: 0.55 }, colors: ["#8b5cf6", "#ec4899", "#f59e0b", "#10b981"] })
    }
  }, [pct])

  const radius = 52
  const circumference = 2 * Math.PI * radius

  return (
    <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-2xl space-y-6">
      <div className="bg-card rounded-3xl border p-8 text-center">
        <div className="relative mx-auto size-36">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
            <circle cx="60" cy="60" r={radius} className="stroke-muted" strokeWidth="10" fill="none" />
            <motion.circle
              cx="60"
              cy="60"
              r={radius}
              stroke="url(#quiz-gradient)"
              strokeWidth="10"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              initial={{ strokeDashoffset: circumference }}
              animate={{ strokeDashoffset: circumference * (1 - pct / 100) }}
              transition={{ duration: 1.1, ease: "easeOut" }}
            />
            <defs>
              <linearGradient id="quiz-gradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
            </defs>
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-4xl font-semibold">{pct}%</span>
            <span className="text-muted-foreground text-xs">
              {correct}/{answers.length} câu
            </span>
          </div>
        </div>
        <h2 className="font-display mt-5 text-3xl font-semibold">
          {pct === 100 ? "Hoàn hảo! 🏆" : pct >= 80 ? "Xuất sắc! 🎉" : pct >= 50 ? "Khá lắm, cố thêm chút nữa 💪" : "Ôn lại rồi thử lần nữa nhé 🌱"}
        </h2>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {wrong.length > 0 && (
            <Button onClick={onRetryWrong} className="h-11">
              <RotateCcw /> Làm lại {wrong.length} câu sai
            </Button>
          )}
          <Button variant="outline" onClick={onNew} className="h-11">
            Quiz mới
          </Button>
        </div>
      </div>

      {wrong.length > 0 && (
        <div className="bg-card rounded-3xl border p-6">
          <h3 className="mb-3 font-semibold">Các từ cần ôn lại</h3>
          <ul className="divide-y">
            {wrong.map((a, i) => (
              <li key={i} className="flex items-center gap-3 py-3">
                <SpeakButton
                  text={a.question.word.term}
                  accent={accentOf(a.question.word.language)}
                  audioUrl={a.question.word.audio_uk}
                  label=""
                  size="sm"
                  className="w-7 justify-center px-0"
                />
                <span className={cn(termFont(a.question.word.language), "text-lg font-semibold")}>{a.question.word.term}</span>
                <span className="text-muted-foreground min-w-0 flex-1 truncate">{a.question.word.meaning_vi}</span>
                {a.given && <span className="hidden text-sm text-rose-600 line-through sm:inline dark:text-rose-300">{a.given}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </motion.div>
  )
}
