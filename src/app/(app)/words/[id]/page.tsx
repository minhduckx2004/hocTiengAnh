import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"

import { BlurFade } from "@/components/ui/blur-fade"
import { Button } from "@/components/ui/button"
import { WordActions } from "@/components/word/word-actions"
import { WordBody, WordHeader } from "@/components/word/word-detail"
import { getFolders, getWord } from "@/lib/data"

export default async function WordPage({ params }: PageProps<"/words/[id]">) {
  const { id } = await params
  const [word, folders] = await Promise.all([getWord(id), getFolders()])
  if (!word) notFound()
  const folder = folders.find((f) => f.id === word.folder_id)

  return (
    <BlurFade className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm">
          <Link href={folder ? `/folders/${folder.id}` : "/library"}>
            <ArrowLeft /> {folder ? `${folder.emoji} ${folder.name}` : "Thư viện"}
          </Link>
        </Button>
        <div className="flex gap-2">
          <WordActions word={word} folders={folders} variant="buttons" redirectAfterDelete={folder ? `/folders/${folder.id}` : "/library"} />
        </div>
      </div>
      <article className="bg-card space-y-8 rounded-3xl border p-6 sm:p-10">
        <WordHeader word={word} />
        <WordBody word={word} personalNote={word.personal_note} />
      </article>
    </BlurFade>
  )
}
