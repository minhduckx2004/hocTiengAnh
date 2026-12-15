"use client"

import { Check, Search } from "lucide-react"
import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { PosBadge } from "@/components/word/pos-badge"
import { SpeakButton } from "@/components/word/speak-button"
import { WordBody, WordHeader } from "@/components/word/word-detail"
import { readingOf, termFont } from "@/lib/lang"
import { accentOf } from "@/lib/speech"
import { normalize, stripDiacritics } from "@/lib/text"
import type { WordContent } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Danh sách từ của một kho — bấm vào để xem chi tiết. */
export function DeckWordList({ words, knownTerms }: { words: WordContent[]; knownTerms: string[] }) {
  const [open, setOpen] = useState<WordContent | null>(null)
  const [query, setQuery] = useState("")
  const [onlyMissing, setOnlyMissing] = useState(false)
  const known = useMemo(() => new Set(knownTerms), [knownTerms])
  const missing = words.length - known.size

  const shown = useMemo(() => {
    const q = stripDiacritics(normalize(query))
    return words
      .map((word, index) => ({ word, index }))
      .filter(({ word }) => !onlyMissing || !known.has(word.term))
      .filter(
        ({ word }) =>
          !q || stripDiacritics(normalize(`${word.term} ${word.traditional} ${word.pinyin} ${word.han_viet} ${word.meaning_vi}`)).includes(q)
      )
  }, [words, query, onlyMissing, known])

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <InputGroup className="h-10 max-w-sm flex-1 rounded-full">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput placeholder={`Tìm trong ${words.length} từ…`} value={query} onChange={(e) => setQuery(e.target.value)} />
        </InputGroup>
        {known.size > 0 && missing > 0 && (
          <Button variant={onlyMissing ? "secondary" : "ghost"} size="sm" onClick={() => setOnlyMissing((v) => !v)} aria-pressed={onlyMissing}>
            Chỉ từ chưa có ({missing})
          </Button>
        )}
      </div>
      {shown.length === 0 && (
        <p className="text-muted-foreground rounded-2xl border border-dashed p-8 text-center text-sm">Không có từ nào khớp “{query}”.</p>
      )}
      <div className={cn("bg-card divide-y overflow-hidden rounded-2xl border", shown.length === 0 && "hidden")}>
        {shown.map(({ word, index }) => (
          <div
            key={word.term}
            role="button"
            tabIndex={0}
            onClick={() => setOpen(word)}
            onKeyDown={(e) => e.key === "Enter" && setOpen(word)}
            className="hover:bg-muted/50 flex cursor-pointer items-center gap-3 px-4 py-3 transition"
          >
            <span className="text-muted-foreground/70 hidden w-7 shrink-0 text-right text-xs tabular-nums sm:inline">{index + 1}</span>
            <SpeakButton
              text={word.term}
              accent={accentOf(word.language)}
              audioUrl={word.audio_uk}
              label=""
              size="sm"
              className="w-7 shrink-0 justify-center px-0"
            />
            <div className="w-28 shrink-0 sm:w-44">
              <p className={cn(termFont(word.language), "truncate text-lg font-semibold")}>{word.term}</p>
              <p className={cn("text-muted-foreground truncate text-xs sm:hidden", word.language === "zh" ? "pinyin" : "ipa")}>{readingOf(word)}</p>
            </div>
            <PosBadge pos={word.part_of_speech} short className="hidden h-5 px-2 text-[11px] sm:inline-flex" />
            <span className={cn("text-muted-foreground hidden w-36 shrink-0 truncate text-sm sm:inline", word.language === "zh" ? "pinyin" : "ipa")}>
              {readingOf(word)}
            </span>
            <span className="min-w-0 flex-1 truncate">{word.meaning_vi}</span>
            {known.has(word.term) && (
              <span className="flex shrink-0 items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400" title="Đã có trong sổ">
                <Check className="size-3.5" />
                <span className="hidden sm:inline">Đã có</span>
              </span>
            )}
          </div>
        ))}
      </div>

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-xl">
          {open && (
            <>
              <SheetHeader className="sr-only">
                <SheetTitle>{open.term}</SheetTitle>
                <SheetDescription>{open.meaning_vi}</SheetDescription>
              </SheetHeader>
              <div className="space-y-8 p-6 sm:p-8">
                <WordHeader word={open} size="md" />
                <WordBody word={open} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
