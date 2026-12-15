"use client"

import confetti from "canvas-confetti"
import { AnimatePresence, motion, useMotionValue, useTransform } from "motion/react"
import { ArrowLeftRight, Home, Keyboard, RotateCcw, Target, Volume2, VolumeX } from "lucide-react"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Kbd } from "@/components/ui/kbd"
import { Progress } from "@/components/ui/progress"
import { Highlight } from "@/components/word/highlight"
import { PosBadge } from "@/components/word/pos-badge"
import { Pronunciation } from "@/components/word/pronunciation"
import { SpeakButton } from "@/components/word/speak-button"
import { refreshAfterStudy, reviewWord } from "@/lib/actions/study"
import { exampleText, termFont } from "@/lib/lang"
import { accentOf, speak } from "@/lib/speech"
import { formatInterval, previewIntervals, type Grade } from "@/lib/srs"
import type { Word } from "@/lib/types"
import { cn } from "@/lib/utils"

type Mode = "srs" | "cram"
const LEARNING_WINDOW = 20 * 60 * 1000

const RATINGS: { grade: Grade; label: string; key: string; className: string }[] = [
  { grade: 1, label: "Quên", key: "1", className: "border-rose-500/30 bg-rose-500/8 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300" },
  { grade: 2, label: "Khó", key: "2", className: "border-amber-500/30 bg-amber-500/8 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300" },
  { grade: 3, label: "Nhớ", key: "3", className: "border-emerald-500/30 bg-emerald-500/8 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300" },
  { grade: 4, label: "Dễ", key: "4", className: "border-sky-500/30 bg-sky-500/8 text-sky-700 hover:bg-sky-500/15 dark:text-sky-300" },
]

function usePersistentState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial)
  useEffect(() => {
    const raw = localStorage.getItem(key)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (raw !== null) setValue(JSON.parse(raw) as T)
  }, [key])
  const update = useCallback(
    (v: T) => {
      setValue(v)
      localStorage.setItem(key, JSON.stringify(v))
    },
    [key]
  )
  return [value, update] as const
}

export function FlashcardSession({ cards, mode }: { cards: Word[]; mode: Mode }) {
  const [queue, setQueue] = useState<Word[]>(cards)
  const [position, setPosition] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [front, setFront] = usePersistentState<"term" | "meaning">("lexi:card-front", "term")
  const [autoSpeak, setAutoSpeak] = usePersistentState("lexi:auto-speak", true)
  const [intervals, setIntervals] = useState<Record<Grade, number> | null>(null)
  const [stats, setStats] = useState({ reviewed: 0, again: 0, good: 0 })
  const finishedRef = useRef(false)

  const card = queue[position]
  const finished = !card
  const total = queue.length

  // Xem trước khoảng ôn cho từng nút
  useEffect(() => {
    if (!card || mode !== "srs") return
    let alive = true
    previewIntervals(card.srs).then((r) => alive && setIntervals(r))
    return () => {
      alive = false
    }
  }, [card, mode])

  // Tự phát âm khi mặt trước là từ
  useEffect(() => {
    if (card && autoSpeak && front === "term" && !flipped) speak(card.term, accentOf(card.language), card.audio_uk)
  }, [card, autoSpeak, front, flipped])

  useEffect(() => {
    if (finished && stats.reviewed > 0 && !finishedRef.current) {
      finishedRef.current = true
      confetti({ particleCount: 160, spread: 90, origin: { y: 0.6 }, colors: ["#8b5cf6", "#ec4899", "#f59e0b", "#10b981"] })
      void refreshAfterStudy()
    }
  }, [finished, stats.reviewed])

  const rate = useCallback(
    (grade: Grade) => {
      if (!card || !flipped) return
      setStats((s) => ({
        reviewed: s.reviewed + 1,
        again: s.again + (grade === 1 ? 1 : 0),
        good: s.good + (grade >= 3 ? 1 : 0),
      }))
      setFlipped(false)
      setIntervals(null)

      if (mode === "cram") {
        if (grade === 1) setQueue((q) => [...q, card])
        setPosition((p) => p + 1)
        return
      }

      const current = card
      setPosition((p) => p + 1)
      reviewWord(current.id, grade).then((res) => {
        if (!res.ok) {
          toast.error(res.error)
          return
        }
        const { due_at, srs } = res.data!
        // Thẻ còn trong bước học (đến hạn trong ~20 phút) → cho quay lại cuối phiên
        if (new Date(due_at).getTime() - Date.now() < LEARNING_WINDOW) {
          setQueue((q) => [...q, { ...current, srs, due_at }])
        }
      })
    },
    [card, flipped, mode]
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault()
        setFlipped((f) => !f)
      } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
        const g = Number(e.key) as Grade
        if (mode === "cram" && (g === 2 || g === 4)) return
        rate(g)
      } else if (e.key.toLowerCase() === "s" && card) {
        speak(card.term, accentOf(card.language), card.audio_uk)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [flipped, rate, mode, card])

  if (!cards.length) {
    return (
      <Empty className="bg-card rounded-3xl border py-20">
        <EmptyHeader>
          <EmptyMedia variant="icon">🎉</EmptyMedia>
          <EmptyTitle>Không có thẻ nào cần ôn</EmptyTitle>
          <EmptyDescription>
            {mode === "srs"
              ? "Bạn đã ôn hết thẻ đến hạn. Quay lại sau, hoặc ôn tự do / làm quiz nhé."
              : "Phạm vi này chưa có từ nào."}
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent className="flex-row justify-center">
          <Button asChild variant="outline">
            <Link href="/flashcards?mode=cram">
              <RotateCcw /> Ôn tự do
            </Link>
          </Button>
          <Button asChild>
            <Link href="/quiz">
              <Target /> Làm quiz
            </Link>
          </Button>
        </EmptyContent>
      </Empty>
    )
  }

  if (finished) {
    const accuracy = stats.reviewed ? Math.round((stats.good / stats.reviewed) * 100) : 0
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-card mx-auto max-w-lg rounded-3xl border p-8 text-center shadow-sm"
      >
        <div className="text-6xl">🏆</div>
        <h2 className="font-display mt-4 text-3xl font-semibold">Xong phiên ôn!</h2>
        <p className="text-muted-foreground mt-2">Bộ não của bạn vừa được tập thể dục 💪</p>
        <dl className="mt-8 grid grid-cols-3 gap-3">
          <div className="bg-muted/50 rounded-2xl p-4">
            <dt className="text-muted-foreground text-xs">Lượt ôn</dt>
            <dd className="mt-1 text-2xl font-semibold">{stats.reviewed}</dd>
          </div>
          <div className="bg-muted/50 rounded-2xl p-4">
            <dt className="text-muted-foreground text-xs">Nhớ được</dt>
            <dd className="mt-1 text-2xl font-semibold">{accuracy}%</dd>
          </div>
          <div className="bg-muted/50 rounded-2xl p-4">
            <dt className="text-muted-foreground text-xs">Quên</dt>
            <dd className="mt-1 text-2xl font-semibold">{stats.again}</dd>
          </div>
        </dl>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <Button asChild variant="outline">
            <Link href="/">
              <Home /> Trang chủ
            </Link>
          </Button>
          <Button asChild>
            <Link href="/quiz">
              <Target /> Làm quiz củng cố
            </Link>
          </Button>
        </div>
      </motion.div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 sm:space-y-6">
      <div className="flex items-center gap-3">
        <Progress value={(position / total) * 100} className="h-2 flex-1" />
        <span className="text-muted-foreground text-sm tabular-nums">
          {position + 1}/{total}
        </span>
      </div>

      <div className="flex items-center justify-between">
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setFront(front === "term" ? "meaning" : "term")}>
            <ArrowLeftRight /> Mặt trước: {front === "term" ? "Từ" : "Nghĩa"}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setAutoSpeak(!autoSpeak)} aria-pressed={autoSpeak}>
            {autoSpeak ? <Volume2 /> : <VolumeX />} Tự đọc
          </Button>
        </div>
        <span className="text-muted-foreground hidden items-center gap-1.5 text-xs sm:flex">
          <Keyboard className="size-3.5" /> <Kbd>Space</Kbd> lật · <Kbd>1</Kbd>–<Kbd>4</Kbd> chấm · <Kbd>S</Kbd> đọc
        </span>
      </div>

      <AnimatePresence mode="wait">
        <FlipCard key={`${card.id}-${position}`} word={card} front={front} flipped={flipped} onFlip={() => setFlipped((f) => !f)} onSwipe={rate} />
      </AnimatePresence>

      <div className="min-h-[76px]">
        {flipped ? (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("grid gap-2", mode === "srs" ? "grid-cols-4" : "grid-cols-2")}>
            {RATINGS.filter((r) => mode === "srs" || r.grade === 1 || r.grade === 3).map((r) => (
              <button
                key={r.grade}
                onClick={() => rate(r.grade)}
                className={cn("flex flex-col items-center gap-0.5 rounded-2xl border px-2 py-3 transition active:scale-95", r.className)}
              >
                <span className="font-semibold">{mode === "cram" && r.grade === 3 ? "Đã nhớ" : mode === "cram" ? "Chưa nhớ" : r.label}</span>
                <span className="text-xs opacity-75">
                  {mode === "srs" ? (intervals ? formatInterval(intervals[r.grade]) : "…") : r.grade === 1 ? "ôn lại" : "tiếp"}
                  <span className="ml-1 hidden opacity-60 sm:inline">· {r.key}</span>
                </span>
              </button>
            ))}
          </motion.div>
        ) : (
          <Button size="lg" variant="secondary" className="h-14 w-full rounded-2xl text-base" onClick={() => setFlipped(true)}>
            Lật thẻ xem đáp án
          </Button>
        )}
      </div>
    </div>
  )
}

function FlipCard({
  word,
  front,
  flipped,
  onFlip,
  onSwipe,
}: {
  word: Word
  front: "term" | "meaning"
  flipped: boolean
  onFlip: () => void
  onSwipe: (grade: Grade) => void
}) {
  const x = useMotionValue(0)
  const rotateZ = useTransform(x, [-200, 200], [-8, 8])
  const glow = useTransform(x, [-150, 0, 150], ["rgba(244,63,94,0.35)", "rgba(0,0,0,0)", "rgba(16,185,129,0.35)"])
  const example = word.examples[0]
  const zh = word.language === "zh"

  // Tiếng Trung: mặt trước chỉ có chữ Hán (+ nút đọc) để luyện nhận mặt chữ; pinyin ở mặt sau
  const termFace = (
    <div className="flex h-full flex-col items-center justify-center p-8 text-center">
      <PosBadge pos={word.part_of_speech} />
      <p
        className={cn(
          termFont(word.language),
          "mt-5 font-semibold break-words",
          zh ? "text-6xl sm:text-7xl" : "text-5xl tracking-tight sm:text-6xl"
        )}
      >
        {word.term}
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {zh ? (
          <SpeakButton text={word.term} accent="zh" className="aspect-square justify-center px-0" />
        ) : (
          <Pronunciation word={word} className="justify-center gap-x-3" />
        )}
      </div>
    </div>
  )

  const meaningFace = (
    <div className="flex h-full flex-col items-center justify-center p-8 text-center">
      <PosBadge pos={word.part_of_speech} />
      <p className="mt-5 text-3xl font-semibold sm:text-4xl">{word.meaning_vi}</p>
      {word.definition_en && <p className="text-muted-foreground mt-3 max-w-md">{word.definition_en}</p>}
    </div>
  )

  const detailFace = (
    <div className="flex h-full flex-col overflow-y-auto p-7 sm:p-9">
      {front === "term" ? (
        <>
          {zh && (
            <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
              <span className="font-han text-3xl font-semibold">{word.term}</span>
              <Pronunciation word={word} size="sm" />
            </div>
          )}
          <p className="text-3xl font-semibold sm:text-4xl">{word.meaning_vi}</p>
          {word.definition_en && <p className="text-muted-foreground mt-2">{word.definition_en}</p>}
        </>
      ) : (
        <>
          <p className={cn(termFont(word.language), "font-semibold", zh ? "text-5xl" : "text-4xl tracking-tight")}>{word.term}</p>
          <Pronunciation word={word} compact={!zh} className="mt-2" />
        </>
      )}
      {example && (
        <div className="border-primary/40 mt-6 border-l-2 pl-4">
          <p className={cn("leading-relaxed", zh && "font-han text-lg")}>
            <Highlight text={exampleText(example)} term={word.term} />
          </p>
          {zh && example.pinyin && <p className="pinyin text-foreground/70 mt-0.5 text-sm">{example.pinyin}</p>}
          <p className="text-muted-foreground mt-0.5 text-sm">{example.vi}</p>
        </div>
      )}
      {word.collocations.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-1.5">
          {word.collocations.slice(0, 4).map((c) => (
            <span key={c.phrase} className={cn("bg-muted rounded-full px-3 py-1 text-sm", zh && "font-han")} title={c.pinyin ? `${c.pinyin} — ${c.meaning_vi}` : c.meaning_vi}>
              {c.phrase}
            </span>
          ))}
        </div>
      )}
      {word.synonyms.length > 0 && (
        <p className="text-muted-foreground mt-4 text-sm">
          <span className="font-medium text-emerald-700 dark:text-emerald-300">≈</span>{" "}
          <span className={cn(zh && "font-han")}>{word.synonyms.slice(0, 4).join(zh ? "、" : ", ")}</span>
        </p>
      )}
    </div>
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: -40, scale: 0.97 }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
      style={{ x, rotate: rotateZ }}
      drag={flipped ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      onDragEnd={(_, info) => {
        if (info.offset.x > 120) onSwipe(3)
        else if (info.offset.x < -120) onSwipe(1)
      }}
      className="relative h-[clamp(300px,calc(100dvh_-_27rem),440px)] touch-pan-y [perspective:1400px] md:h-[min(440px,56dvh)] md:min-h-[340px]"
    >
      <motion.div
        role="button"
        tabIndex={-1}
        onClick={onFlip}
        className="relative size-full cursor-pointer [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: "spring", stiffness: 180, damping: 22 }}
      >
        <motion.div
          style={{ boxShadow: useTransform(glow, (g) => `0 0 0 1px var(--border), 0 30px 60px -30px rgba(80,60,160,0.35), 0 0 60px ${g}`) }}
          className="bg-card backface-hidden absolute inset-0 overflow-hidden rounded-[2rem]"
        >
          <div className="bg-brand-gradient absolute inset-x-0 top-0 h-1.5 opacity-80" />
          {front === "term" ? termFace : meaningFace}
          <p className="text-muted-foreground absolute inset-x-0 bottom-5 text-center text-xs">Chạm hoặc nhấn Space để lật</p>
        </motion.div>
        <motion.div
          style={{ boxShadow: useTransform(glow, (g) => `0 0 0 1px var(--border), 0 30px 60px -30px rgba(80,60,160,0.35), 0 0 60px ${g}`) }}
          className="bg-card backface-hidden absolute inset-0 overflow-hidden rounded-[2rem] [transform:rotateY(180deg)]"
        >
          <div className="bg-brand-gradient absolute inset-x-0 top-0 h-1.5 opacity-80" />
          {detailFace}
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
