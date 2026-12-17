"use client"

import { BookOpen, ClipboardCheck, MessageCircleQuestion } from "lucide-react"
import { useState, type ReactNode } from "react"

import { ChapterChat } from "@/components/teacher/chapter-chat"
import { ChapterQuiz } from "@/components/teacher/chapter-quiz"
import { LessonView } from "@/components/teacher/lesson-view"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { QuizQuestion, TeacherMessage } from "@/lib/teacher/types"

type Tab = "lesson" | "chat" | "quiz"

/** Ba phần của một chương. Các phần luôn được giữ lại khi đổi tab để bài giảng đang viết dở không bị mất. */
export function ChapterStudy({
  chapterId,
  lesson,
  quiz,
  messages,
  attempts,
  chatLimit,
  lessonFooter,
}: {
  chapterId: string
  lesson: string | null
  quiz: QuizQuestion[] | null
  messages: TeacherMessage[]
  attempts: { id: string; score: number; correct: number; total: number; created_at: string }[]
  chatLimit: number
  lessonFooter: ReactNode
}) {
  const [tab, setTab] = useState<Tab>("lesson")

  return (
    <div className="space-y-5">
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="lesson" className="flex-1 sm:px-5">
            <BookOpen /> Bài giảng
          </TabsTrigger>
          <TabsTrigger value="chat" className="flex-1 sm:px-5">
            <MessageCircleQuestion /> Hỏi đáp
          </TabsTrigger>
          <TabsTrigger value="quiz" className="flex-1 sm:px-5">
            <ClipboardCheck /> Kiểm tra
          </TabsTrigger>
        </TabsList>
      </Tabs>

      <div hidden={tab !== "lesson"}>
        <article className="bg-card rounded-3xl border p-5 sm:p-8">
          <LessonView chapterId={chapterId} initialLesson={lesson} />
        </article>
        <div className="mt-4">{lessonFooter}</div>
      </div>
      <div hidden={tab !== "chat"}>
        <ChapterChat chapterId={chapterId} initialMessages={messages} chatLimit={chatLimit} />
      </div>
      <div hidden={tab !== "quiz"}>
        <ChapterQuiz chapterId={chapterId} initialQuiz={quiz} attempts={attempts} />
      </div>
    </div>
  )
}
