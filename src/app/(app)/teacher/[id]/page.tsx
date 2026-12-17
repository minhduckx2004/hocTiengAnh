import { ArrowLeft, ArrowRight, Check, CircleDashed, Trophy } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"

import { DeleteDocumentButton } from "@/components/teacher/delete-document-button"
import { BlurFade } from "@/components/ui/blur-fade"
import { Button } from "@/components/ui/button"
import { getTeacherDocument } from "@/lib/teacher/data"
import { DOC_LANGUAGE_LABEL } from "@/lib/teacher/types"
import { cn } from "@/lib/utils"

export async function generateMetadata({ params }: PageProps<"/teacher/[id]">): Promise<Metadata> {
  const doc = await getTeacherDocument((await params).id)
  return { title: doc ? doc.document.title : "Giáo viên AI" }
}

export default async function TeacherDocumentPage({ params }: PageProps<"/teacher/[id]">) {
  const { id } = await params
  const doc = await getTeacherDocument(id)
  if (!doc) notFound()
  const { document, chapters } = doc
  const studied = chapters.filter((c) => c.opened_at).length
  const next = chapters.find((c) => !c.opened_at) ?? chapters.find((c) => c.best_score === null) ?? chapters[0]

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/teacher">
            <ArrowLeft /> Giáo viên AI
          </Link>
        </Button>
        <DeleteDocumentButton id={document.id} title={document.title} />
      </div>

      <BlurFade>
        <section className="bg-card relative overflow-hidden rounded-3xl border p-6 sm:p-8">
          <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="relative space-y-3">
            <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {[document.subject, DOC_LANGUAGE_LABEL[document.doc_language]].filter(Boolean).join(" · ")}
            </p>
            <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{document.title}</h1>
            {document.summary && <p className="text-muted-foreground">{document.summary}</p>}
            <p className="text-muted-foreground text-xs">
              {document.file_name} · {chapters.length} chương · đã học {studied}/{chapters.length}
            </p>
            {next && (
              <Button asChild size="lg" className="bg-brand-gradient mt-2 h-11 border-0 text-white shadow-lg shadow-violet-500/25">
                <Link href={`/teacher/${document.id}/${next.id}`}>
                  {studied === 0 ? "Bắt đầu học chương 1" : `Học tiếp: chương ${next.position}`} <ArrowRight />
                </Link>
              </Button>
            )}
          </div>
        </section>
      </BlurFade>

      <ol className="space-y-2">
        {chapters.map((c, i) => (
          <BlurFade key={c.id} delay={0.03 * i}>
            <li>
              <Link
                href={`/teacher/${document.id}/${c.id}`}
                className="group bg-card hover:border-primary/30 flex items-start gap-4 rounded-2xl border p-4 transition hover:shadow-md sm:p-5"
              >
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl font-semibold tabular-nums",
                    c.opened_at ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : "bg-muted text-muted-foreground"
                  )}
                >
                  {c.opened_at ? <Check className="size-5" /> : c.position}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold group-hover:underline">
                    <span className="text-muted-foreground font-normal">Chương {c.position}. </span>
                    {c.title}
                  </h2>
                  {c.summary && <p className="text-muted-foreground mt-1 text-sm">{c.summary}</p>}
                </div>
                <span className="mt-1 shrink-0">
                  {c.best_score !== null ? (
                    <span
                      className={cn(
                        "flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums",
                        c.best_score >= 80
                          ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                      )}
                      title="Điểm kiểm tra cao nhất"
                    >
                      <Trophy className="size-3.5" /> {c.best_score}%
                    </span>
                  ) : c.opened_at ? (
                    <span className="text-muted-foreground text-xs">Chưa kiểm tra</span>
                  ) : (
                    <CircleDashed className="text-muted-foreground/60 size-5" aria-label="Chưa học" />
                  )}
                </span>
              </Link>
            </li>
          </BlurFade>
        ))}
      </ol>
    </div>
  )
}
