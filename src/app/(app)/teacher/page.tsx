import { ArrowUpRight, BookOpenCheck, GraduationCap } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { UploadDocument } from "@/components/teacher/upload-document"
import { AuroraText } from "@/components/ui/aurora-text"
import { BlurFade } from "@/components/ui/blur-fade"
import { getTeacherDocuments, type DocumentWithProgress } from "@/lib/teacher/data"
import { DOC_LIMIT } from "@/lib/teacher/quota"
import { DOC_LANGUAGE_LABEL } from "@/lib/teacher/types"

export const metadata: Metadata = { title: "Giáo viên AI" }

export default async function TeacherPage() {
  const documents = await getTeacherDocuments()

  return (
    <div className="space-y-8 sm:space-y-10">
      <BlurFade>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-5xl">
          Giáo viên{" "}
          <AuroraText colors={["#8b5cf6", "#ec4899", "#f59e0b", "#8b5cf6"]} className="italic">
            AI
          </AuroraText>
        </h1>
        <p className="text-muted-foreground mt-2 max-w-2xl text-sm sm:text-base">
          Tải giáo trình, bài giảng hay tài liệu ôn thi lên: giáo viên chia thành từng chương, giảng lại dễ hiểu bằng tiếng Việt, trả lời
          câu hỏi của bạn và ra đề kiểm tra sau mỗi chương.
        </p>
      </BlurFade>

      <BlurFade delay={0.05}>
        <UploadDocument docLimit={DOC_LIMIT} />
      </BlurFade>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Tài liệu của bạn</h2>
        {documents.length === 0 ? (
          <div className="text-muted-foreground rounded-2xl border border-dashed p-8 text-center text-sm">
            <GraduationCap className="mx-auto mb-2 size-8 opacity-60" />
            Chưa có tài liệu nào. Tải một file lên để bắt đầu buổi học đầu tiên nhé.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {documents.map((doc, i) => (
              <BlurFade key={doc.id} delay={0.03 * i}>
                <DocumentCard doc={doc} />
              </BlurFade>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function DocumentCard({ doc }: { doc: DocumentWithProgress }) {
  const percent = doc.chapters ? Math.round((doc.studied / doc.chapters) * 100) : 0
  return (
    <Link
      href={`/teacher/${doc.id}`}
      className="group bg-card hover:border-primary/30 flex h-full flex-col gap-3 rounded-2xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-violet-500/5"
    >
      <div className="flex items-start gap-3">
        <span className="bg-primary/10 text-primary flex size-11 shrink-0 items-center justify-center rounded-2xl">
          <BookOpenCheck className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold group-hover:underline">{doc.title}</h3>
          <p className="text-muted-foreground mt-0.5 text-xs">
            {[doc.subject, DOC_LANGUAGE_LABEL[doc.doc_language], `${doc.chapters} chương`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <ArrowUpRight className="text-muted-foreground size-4 shrink-0 opacity-0 transition-all group-hover:opacity-100" />
      </div>
      {doc.summary && <p className="text-muted-foreground line-clamp-2 text-sm">{doc.summary}</p>}
      <div className="mt-auto space-y-1.5 pt-1">
        <div className="bg-muted h-1.5 overflow-hidden rounded-full">
          <div className="bg-brand-gradient h-full rounded-full" style={{ width: `${percent}%` }} />
        </div>
        <p className="text-muted-foreground flex justify-between gap-2 text-xs tabular-nums">
          <span>
            Đã học {doc.studied}/{doc.chapters} chương
          </span>
          <span>{doc.tested ? `${doc.tested} bài kiểm tra · TB ${doc.avgScore}%` : "Chưa làm bài kiểm tra"}</span>
        </p>
      </div>
    </Link>
  )
}
