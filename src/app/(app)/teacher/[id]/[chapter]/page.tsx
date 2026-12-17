import { ArrowLeft, ArrowRight, BookPlus } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { ChapterStudy } from "@/components/teacher/chapter-study"
import { BlurFade } from "@/components/ui/blur-fade"
import { Button } from "@/components/ui/button"
import { getChapter, getChapterMessages, getQuizAttempts, getTeacherDocument } from "@/lib/teacher/data"
import { CHAT_LIMIT } from "@/lib/teacher/quota"

export async function generateMetadata({ params }: PageProps<"/teacher/[id]/[chapter]">): Promise<Metadata> {
  const chapter = await getChapter((await params).chapter)
  return { title: chapter ? chapter.title : "Giáo viên AI" }
}

export default async function TeacherChapterPage({ params }: PageProps<"/teacher/[id]/[chapter]">) {
  const { id, chapter: chapterId } = await params
  const [chapter, doc] = await Promise.all([getChapter(chapterId), getTeacherDocument(id)])
  if (!chapter || !doc || chapter.document_id !== id) notFound()
  const [messages, attempts] = await Promise.all([getChapterMessages(chapter.id), getQuizAttempts(chapter.id)])

  const index = doc.chapters.findIndex((c) => c.id === chapter.id)
  const prev = doc.chapters[index - 1]
  const next = doc.chapters[index + 1]

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={`/teacher/${id}`}>
          <ArrowLeft /> <span className="max-w-[60vw] truncate">{doc.document.title}</span>
        </Link>
      </Button>

      <BlurFade>
        <header className="space-y-2">
          <p className="text-primary text-sm font-medium">
            Chương {chapter.position}/{doc.chapters.length}
          </p>
          <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-4xl">{chapter.title}</h1>
          {chapter.summary && <p className="text-muted-foreground">{chapter.summary}</p>}
        </header>
      </BlurFade>

      <ChapterStudy
        key={chapter.id}
        chapterId={chapter.id}
        lesson={chapter.lesson}
        quiz={chapter.quiz}
        messages={messages}
        attempts={attempts}
        chatLimit={CHAT_LIMIT}
        lessonFooter={
          <div className="space-y-4">
            <div className="bg-primary/5 flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center">
              <p className="flex-1 text-sm">
                Muốn ôn từ vựng của chương này? AI lọc từ khoá quan trọng, tra nghĩa, ví dụ rồi thêm vào sổ để ôn bằng flashcard.
              </p>
              <Button asChild variant="secondary" className="shrink-0">
                <Link href={`/add?chapter=${chapter.id}`}>
                  <BookPlus /> Thêm từ khoá chương này vào sổ
                </Link>
              </Button>
            </div>
            <nav className="flex items-center justify-between gap-2">
              {prev ? (
                <Button asChild variant="ghost" className="max-w-[48%]">
                  <Link href={`/teacher/${id}/${prev.id}`}>
                    <ArrowLeft /> <span className="truncate">Chương {prev.position}</span>
                  </Link>
                </Button>
              ) : (
                <span />
              )}
              {next && (
                <Button asChild variant="outline" className="max-w-[48%]">
                  <Link href={`/teacher/${id}/${next.id}`}>
                    <span className="truncate">Chương {next.position}: {next.title}</span> <ArrowRight />
                  </Link>
                </Button>
              )}
            </nav>
          </div>
        }
      />
    </div>
  )
}
