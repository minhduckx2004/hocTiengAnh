import type { Metadata } from "next"
import Link from "next/link"

import { BlurFade } from "@/components/ui/blur-fade"
import { WordList } from "@/components/word/word-list"
import { getFolders, getWords, type WordFilter } from "@/lib/data"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Thư viện từ" }

const FILTERS: { value: WordFilter; label: string; title: string; empty: string }[] = [
  { value: "all", label: "Tất cả", title: "Thư viện từ", empty: "Bấm “Thêm từ mới” để dán bảng từ vựng của bạn." },
  { value: "due", label: "Đến hạn ôn", title: "Từ đến hạn ôn", empty: "Không có từ nào đến hạn. Tuyệt vời!" },
  { value: "new", label: "Mới", title: "Từ mới chưa học", empty: "Bạn đã học hết từ mới rồi." },
  { value: "hard", label: "Từ khó", title: "Từ khó", empty: "Chưa có từ khó nào — từ hay sai khi ôn/quiz sẽ hiện ở đây." },
  { value: "unsorted", label: "Chưa phân loại", title: "Chưa phân loại", empty: "Mọi từ đều đã nằm trong folder." },
]

export default async function LibraryPage({ searchParams }: PageProps<"/library">) {
  const params = await searchParams
  const filter = (FILTERS.find((f) => f.value === params.filter)?.value ?? "all") as WordFilter
  const current = FILTERS.find((f) => f.value === filter)!
  const [words, folders] = await Promise.all([getWords({ filter }), getFolders()])

  return (
    <div className="space-y-6">
      <BlurFade>
        <h1 className="font-display text-4xl font-semibold tracking-tight">{current.title}</h1>
        <p className="text-muted-foreground mt-1">{words.length} từ</p>
      </BlurFade>

      <nav className="flex flex-wrap gap-2" aria-label="Lọc từ">
        {FILTERS.map((f) => (
          <Link
            key={f.value}
            href={f.value === "all" ? "/library" : `/library?filter=${f.value}`}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm transition",
              f.value === filter ? "bg-foreground text-background border-foreground" : "hover:bg-muted"
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      <WordList key={filter} words={words} folders={folders} emptyTitle="Trống" emptyText={current.empty} />
    </div>
  )
}
