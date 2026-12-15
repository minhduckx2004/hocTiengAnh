import type { Metadata } from "next"

import { QuizRunner } from "@/components/study/quiz-runner"
import { ScopeSelect } from "@/components/study/study-toolbar"
import { BlurFade } from "@/components/ui/blur-fade"
import { getFolders, getLang, getWords } from "@/lib/data"
import type { QuizWord } from "@/lib/quiz"

export const metadata: Metadata = { title: "Quiz" }

export default async function QuizPage({ searchParams }: PageProps<"/quiz">) {
  const params = await searchParams
  const folderId = typeof params.folder === "string" ? params.folder : null
  const hardOnly = params.hard === "1"
  const [folders, words, lang] = await Promise.all([
    getFolders(),
    getWords({ folderId, filter: hardOnly ? "hard" : "all" }),
    getLang(),
  ])

  const pool: QuizWord[] = words.map((w) => ({
    id: w.id,
    term: w.term,
    meaning_vi: w.meaning_vi,
    part_of_speech: w.part_of_speech,
    ipa_uk: w.ipa_uk,
    ipa_us: w.ipa_us,
    audio_uk: w.audio_uk,
    audio_us: w.audio_us,
    definition_en: w.definition_en,
    examples: w.examples,
    cloze: w.cloze,
    folder_id: w.folder_id,
    language: w.language,
    pinyin: w.pinyin,
    han_viet: w.han_viet,
    traditional: w.traditional,
  }))

  return (
    <div className="space-y-5 sm:space-y-8">
      <BlurFade className="flex items-end justify-between gap-3 sm:gap-4">
        <div className="shrink-0">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Quiz</h1>
          <p className="text-muted-foreground mt-1 text-sm sm:text-base">{pool.length} từ trong phạm vi</p>
        </div>
        <ScopeSelect folders={folders} allowHard className="min-w-0 flex-1 sm:max-w-60 sm:min-w-48" />
      </BlurFade>
      <QuizRunner key={`${lang}-${folderId}-${hardOnly}`} words={pool} lang={lang} />
    </div>
  )
}
