import { ArrowLeft } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { AddDeckButton } from "@/components/decks/add-deck-button"
import { DeckWordList } from "@/components/decks/deck-word-list"
import { LangSync } from "@/components/layout/lang-switch"
import { BlurFade } from "@/components/ui/blur-fade"
import { Button } from "@/components/ui/button"
import { getKnownTerms } from "@/lib/data"
import { getDeck } from "@/lib/decks"
import { normalize } from "@/lib/text"
import { folderStyle } from "@/lib/ui"
import { cn } from "@/lib/utils"

export async function generateMetadata({ params }: PageProps<"/decks/[slug]">): Promise<Metadata> {
  const deck = await getDeck((await params).slug)
  return { title: deck ? `Kho: ${deck.title}` : "Kho từ vựng" }
}

export default async function DeckPage({ params }: PageProps<"/decks/[slug]">) {
  const { slug } = await params
  const deck = await getDeck(slug)
  if (!deck) notFound()
  const known = await getKnownTerms(deck.language)
  const knownTerms = deck.words.filter((w) => known.has(normalize(w.term))).map((w) => w.term)
  const missing = deck.words.length - knownTerms.length
  const style = folderStyle(deck.color)

  return (
    <div className="space-y-6">
      <LangSync lang={deck.language} />
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/decks">
          <ArrowLeft /> Kho từ vựng
        </Link>
      </Button>
      <BlurFade>
        <section className="bg-card relative overflow-hidden rounded-3xl border p-6 sm:p-8">
          <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full opacity-25 blur-3xl" style={{ background: style.glow }} />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-4">
              <span className={cn("flex size-16 shrink-0 items-center justify-center rounded-2xl text-4xl ring-1 ring-inset", style.tile)}>{deck.emoji}</span>
              <div>
                <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{deck.title}</h1>
                <p className="text-muted-foreground mt-1 text-sm">
                  {deck.words.length} từ · {deck.description}
                </p>
              </div>
            </div>
            <AddDeckButton slug={deck.slug} missing={missing} total={deck.words.length} />
          </div>
        </section>
      </BlurFade>
      <BlurFade delay={0.06}>
        <DeckWordList words={deck.words} knownTerms={knownTerms} />
      </BlurFade>
    </div>
  )
}
