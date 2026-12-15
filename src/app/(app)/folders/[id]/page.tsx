import { GalleryVerticalEnd, Sparkles, Target } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"

import { FolderCard } from "@/components/folders/folder-card"
import { FolderMenu } from "@/components/folders/folder-menu"
import { BlurFade } from "@/components/ui/blur-fade"
import { Button } from "@/components/ui/button"
import { WordList } from "@/components/word/word-list"
import { LangSync } from "@/components/layout/lang-switch"
import { getFolderLanguage, getFolders, getWords } from "@/lib/data"
import { folderStyle } from "@/lib/ui"
import { cn } from "@/lib/utils"

export default async function FolderPage({ params }: PageProps<"/folders/[id]">) {
  const { id } = await params
  const lang = await getFolderLanguage(id)
  if (!lang) notFound()
  const folders = await getFolders(lang)
  const folder = folders.find((f) => f.id === id)
  if (!folder) notFound()

  const words = await getWords({ folderId: id, lang })
  const children = folders.filter((f) => f.parent_id === id)
  const parent = folder.parent_id ? folders.find((f) => f.id === folder.parent_id) : null
  const style = folderStyle(folder.color)

  return (
    <div className="space-y-8">
      <LangSync lang={lang} />
      <BlurFade>
        <section className="bg-card relative overflow-hidden rounded-3xl border p-6 sm:p-8">
          <div
            className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full opacity-25 blur-3xl"
            style={{ background: style.glow }}
          />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-4">
              <span className={cn("flex size-16 items-center justify-center rounded-2xl text-4xl ring-1 ring-inset", style.tile)}>
                {folder.emoji}
              </span>
              <div>
                {parent && (
                  <Link href={`/folders/${parent.id}`} className="text-muted-foreground hover:text-foreground text-sm">
                    {parent.emoji} {parent.name} ›
                  </Link>
                )}
                <h1 className="font-display text-4xl font-semibold tracking-tight">{folder.name}</h1>
                <p className="text-muted-foreground mt-1 text-sm">
                  {words.length} từ{children.length > 0 && ` · gồm cả ${children.length} folder con`}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link href={`/add?folder=${folder.id}`}>
                  <Sparkles /> Thêm từ
                </Link>
              </Button>
              <Button asChild variant="outline" disabled={!words.length}>
                <Link href={`/quiz?folder=${folder.id}`}>
                  <Target /> Quiz
                </Link>
              </Button>
              <Button asChild disabled={!words.length}>
                <Link href={`/flashcards?folder=${folder.id}`}>
                  <GalleryVerticalEnd /> Ôn flashcard
                </Link>
              </Button>
              <FolderMenu folder={folder} folders={folders} />
            </div>
          </div>
        </section>
      </BlurFade>

      {children.length > 0 && (
        <BlurFade delay={0.06}>
          <section>
            <h2 className="mb-3 text-sm font-semibold">Folder con</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {children.map((child) => (
                <FolderCard key={child.id} folder={child} subCount={folders.filter((f) => f.parent_id === child.id).length} />
              ))}
            </div>
          </section>
        </BlurFade>
      )}

      <BlurFade delay={0.1}>
        <WordList
          words={words}
          folders={folders}
          emptyTitle="Folder này chưa có từ nào"
          emptyText="Bấm “Thêm từ” ở trên và dán bảng từ vựng vào nhé."
        />
      </BlurFade>
    </div>
  )
}
