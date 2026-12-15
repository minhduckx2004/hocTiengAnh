import type { Metadata } from "next"
import Link from "next/link"

import { FlashcardSession } from "@/components/study/flashcard-session"
import { ScopeSelect } from "@/components/study/study-toolbar"
import { BlurFade } from "@/components/ui/blur-fade"
import { getFolders, getStudyQueue, getWords } from "@/lib/data"
import { shuffle } from "@/lib/text"
import type { Word } from "@/lib/types"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Ôn flashcard" }

function interleave(due: Word[], fresh: Word[]) {
  const out: Word[] = []
  const d = [...due]
  const f = [...fresh]
  while (d.length || f.length) {
    for (let i = 0; i < 3 && d.length; i++) out.push(d.shift()!)
    if (f.length) out.push(f.shift()!)
  }
  return out
}

export default async function FlashcardsPage({ searchParams }: PageProps<"/flashcards">) {
  const params = await searchParams
  const mode = params.mode === "cram" ? "cram" : "srs"
  const folderId = typeof params.folder === "string" ? params.folder : null
  const hardOnly = params.hard === "1"
  const folders = await getFolders()

  let cards: Word[]
  if (mode === "srs") {
    const { due, fresh } = await getStudyQueue({ folderId, newLimit: 20 })
    cards = interleave(due, fresh)
  } else {
    cards = shuffle(await getWords({ folderId, filter: hardOnly ? "hard" : "all" })).slice(0, 60)
  }

  const query = (m: string) => {
    const p = new URLSearchParams()
    if (folderId) p.set("folder", folderId)
    if (m === "cram") p.set("mode", "cram")
    if (hardOnly && m === "cram") p.set("hard", "1")
    const s = p.toString()
    return `/flashcards${s ? `?${s}` : ""}`
  }

  return (
    <div className="space-y-5 sm:space-y-8">
      <BlurFade className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Ôn flashcard</h1>
          <p className="text-muted-foreground mt-1 hidden sm:block">
            {mode === "srs" ? "Lịch ôn thông minh: thẻ quay lại đúng lúc bạn sắp quên." : "Ôn tự do: lật thoải mái, không ảnh hưởng lịch ôn."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-muted flex shrink-0 rounded-full p-1 text-sm">
            {[
              { m: "srs", label: "Theo lịch" },
              { m: "cram", label: "Ôn tự do" },
            ].map(({ m, label }) => (
              <Link
                key={m}
                href={query(m)}
                className={cn("rounded-full px-3.5 py-1.5 transition", mode === m ? "bg-background font-medium shadow-sm" : "text-muted-foreground")}
              >
                {label}
              </Link>
            ))}
          </div>
          <ScopeSelect folders={folders} allowHard={mode === "cram"} className="min-w-0 flex-1 sm:min-w-48 sm:flex-none" />
        </div>
      </BlurFade>

      <FlashcardSession key={`${mode}-${folderId}-${hardOnly}`} cards={cards} mode={mode} />
    </div>
  )
}
