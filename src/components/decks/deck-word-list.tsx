"use client"

import { Check, Search } from "lucide-react"
import { useMemo, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { PosBadge } from "@/components/word/pos-badge"
import { SpeakButton } from "@/components/word/speak-button"
import { WordBody, WordHeader } from "@/components/word/word-detail"
import { loadDeckWord } from "@/lib/actions/decks"
import type { DeckRow } from "@/lib/decks"
import { readingOf, termFont } from "@/lib/lang"
import { accentOf } from "@/lib/speech"
import { normalize, stripDiacritics } from "@/lib/text"
import type { WordContent } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Số dòng hiện mỗi lần: kho HSK có tới hơn 1000 từ. */
const STEP = 150

/** Danh sách từ của một kho: bấm vào để xem chi tiết (tải khi cần). */
export function DeckWordList({ slug, rows, knownPositions }: { slug: string; rows: DeckRow[]; knownPositions: number[] }) {
  const [open, setOpen] = useState<DeckRow | null>(null)
  const [detail, setDetail] = useState<{ position: number; word: WordContent | null; error?: string } | null>(null)
  const [query, setQuery] = useState("")
  const [onlyMissing, setOnlyMissing] = useState(false)
  const [limit, setLimit] = useState(STEP)
  const details = useRef(new Map<number, WordContent>())
  const known = useMemo(() => new Set(knownPositions), [knownPositions])
  const missing = rows.length - known.size

  const shown = useMemo(() => {
    const q = stripDiacritics(normalize(query))
    return rows
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => !onlyMissing || !known.has(row.position))
      .filter(
        ({ row }) =>
          !q || stripDiacritics(normalize(`${row.term} ${row.traditional} ${row.pinyin} ${row.han_viet} ${row.meaning_vi}`)).includes(q)
      )
  }, [rows, query, onlyMissing, known])

  function show(row: DeckRow) {
    setOpen(row)
    const cached = details.current.get(row.position)
    if (cached) {
      setDetail({ position: row.position, word: cached })
      return
    }
    setDetail({ position: row.position, word: null })
    loadDeckWord(slug, row.position).then((res) => {
      if (res.ok && res.data) details.current.set(row.position, res.data)
      setDetail((d) =>
        d?.position === row.position ? { position: row.position, word: res.ok ? res.data ?? null : null, error: res.ok ? undefined : res.error } : d
      )
    })
  }

  const word = detail && open && detail.position === open.position ? detail.word : null

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <InputGroup className="h-10 max-w-sm flex-1 rounded-full">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            placeholder={`Tìm trong ${rows.length} từ…`}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(STEP)
            }}
          />
        </InputGroup>
        {known.size > 0 && missing > 0 && (
          <Button
            variant={onlyMissing ? "secondary" : "ghost"}
            size="sm"
            onClick={() => {
              setOnlyMissing((v) => !v)
              setLimit(STEP)
            }}
            aria-pressed={onlyMissing}
          >
            Chỉ từ chưa có ({missing})
          </Button>
        )}
      </div>
      {shown.length === 0 && (
        <p className="text-muted-foreground rounded-2xl border border-dashed p-8 text-center text-sm">
          {query ? `Không có từ nào khớp “${query}”.` : "Bạn đã có hết các từ trong kho này."}
        </p>
      )}
      <div className={cn("bg-card divide-y overflow-hidden rounded-2xl border", shown.length === 0 && "hidden")}>
        {shown.slice(0, limit).map(({ row, index }) => (
          <div
            key={row.position}
            role="button"
            tabIndex={0}
            onClick={() => show(row)}
            onKeyDown={(e) => e.key === "Enter" && show(row)}
            className="hover:bg-muted/50 flex cursor-pointer items-center gap-3 px-4 py-3 transition"
          >
            <span className="text-muted-foreground/70 hidden w-9 shrink-0 text-right text-xs tabular-nums sm:inline">{index + 1}</span>
            <SpeakButton
              text={row.term}
              accent={accentOf(row.language)}
              audioUrl={row.audio_uk}
              label=""
              size="sm"
              className="w-7 shrink-0 justify-center px-0"
            />
            <div className="w-28 shrink-0 sm:w-44">
              <p className={cn(termFont(row.language), "truncate text-lg font-semibold")}>{row.term}</p>
              <p className={cn("text-muted-foreground truncate text-xs sm:hidden", row.language === "zh" ? "pinyin" : "ipa")}>{readingOf(row)}</p>
            </div>
            <PosBadge pos={row.part_of_speech} short className="hidden h-5 px-2 text-[11px] sm:inline-flex" />
            <span className={cn("text-muted-foreground hidden w-36 shrink-0 truncate text-sm sm:inline", row.language === "zh" ? "pinyin" : "ipa")}>
              {readingOf(row)}
            </span>
            <span className="min-w-0 flex-1 truncate">{row.meaning_vi}</span>
            {known.has(row.position) && (
              <span className="flex shrink-0 items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400" title="Đã có trong sổ">
                <Check className="size-3.5" />
                <span className="hidden sm:inline">Đã có</span>
              </span>
            )}
          </div>
        ))}
      </div>
      {shown.length > limit && (
        <div className="mt-3 flex justify-center">
          <Button variant="outline" className="rounded-full" onClick={() => setLimit((l) => l + STEP)}>
            Xem thêm {Math.min(STEP, shown.length - limit)} từ · còn {shown.length - limit}
          </Button>
        </div>
      )}

      <Sheet
        open={!!open}
        onOpenChange={(o) => {
          if (!o) setOpen(null)
        }}
      >
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-xl">
          {open && (
            <>
              <SheetHeader className="sr-only">
                <SheetTitle>{open.term}</SheetTitle>
                <SheetDescription>{open.meaning_vi}</SheetDescription>
              </SheetHeader>
              <div className="space-y-8 p-6 sm:p-8">
                {word ? (
                  <>
                    <WordHeader word={word} size="md" />
                    <WordBody word={word} />
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <p className={cn(termFont(open.language), "text-4xl font-semibold")}>{open.term}</p>
                      <p className="text-muted-foreground">
                        {readingOf(open)} · {open.meaning_vi}
                      </p>
                    </div>
                    {detail?.error ? (
                      <p className="text-destructive text-sm">{detail.error}</p>
                    ) : (
                      <div className="space-y-3">
                        <Skeleton className="h-5 w-2/3" />
                        <Skeleton className="h-20 w-full" />
                        <Skeleton className="h-20 w-full" />
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
