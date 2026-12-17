import { ArrowUpRight, Check, FileText, Plus } from "lucide-react"
import type { Metadata } from "next"
import Link from "next/link"

import { NewFolderButton } from "@/components/folders/new-folder-button"
import { BlurFade } from "@/components/ui/blur-fade"
import { Button } from "@/components/ui/button"
import { getFolders, getKnownTerms, getLang } from "@/lib/data"
import { getDecks, type Deck } from "@/lib/decks"
import { LANGS, termFont } from "@/lib/lang"
import { normalize } from "@/lib/text"
import type { FolderWithCount } from "@/lib/types"
import { folderStyle } from "@/lib/ui"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Kho từ vựng" }

export default async function DecksPage() {
  const lang = await getLang()
  const [known, decks, folders] = await Promise.all([getKnownTerms(lang), getDecks(lang), getFolders(lang)])
  const mine = folders.filter((f) => !f.parent_id)
  const hsk = decks.filter((d) => d.kind === "hsk")
  const topics = decks.filter((d) => d.kind !== "hsk")
  const groups = hsk.length
    ? [
        {
          title: "Theo cấp HSK",
          hint: `Từ vựng HSK 3.0 chính thức, chia theo ${hsk.length} cấp từ dễ đến khó, đã có pinyin, nghĩa, ví dụ… Thêm từng phần vào sổ rồi ôn dần.`,
          decks: hsk,
        },
        { title: "Theo chủ đề", hint: `${topics.length} chủ đề thông dụng trong đời sống, đã ghi sẵn cấp HSK của từng từ.`, decks: topics },
      ]
    : [{ title: "Kho có sẵn", hint: `${decks.length} chủ đề thông dụng, đã có sẵn phiên âm, nghĩa, ví dụ… Thêm vào sổ là ôn được ngay.`, decks }]

  return (
    <div className="space-y-8 sm:space-y-10">
      <BlurFade>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Kho từ vựng</h1>
        <p className="text-muted-foreground mt-1 max-w-2xl text-sm sm:text-base">
          Chọn một kho {LANGS[lang].learner} có sẵn để học ngay, hoặc tự tạo kho của bạn: thêm từ, thêm đề thi/tài liệu để AI lọc ra
          từ khoá quan trọng.
        </p>
      </BlurFade>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Kho của bạn</h2>
            <p className="text-muted-foreground text-sm">Mỗi kho là một folder trong sổ, ôn bằng flashcard và quiz được ngay.</p>
          </div>
          <NewFolderButton folders={folders} label="Tạo kho mới" />
        </div>
        {mine.length === 0 ? (
          <div className="text-muted-foreground rounded-2xl border border-dashed p-6 text-center text-sm">
            Bạn chưa có kho nào. Thêm một kho có sẵn bên dưới, hoặc bấm <b className="text-foreground">Tạo kho mới</b> rồi thêm từ, thêm đề vào.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((folder, i) => (
              <BlurFade key={folder.id} delay={0.03 * i}>
                <MyDeckCard folder={folder} />
              </BlurFade>
            ))}
          </div>
        )}
      </section>

      {groups.map((group) => (
        <section key={group.title} className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">{group.title}</h2>
            <p className="text-muted-foreground text-sm">{group.hint}</p>
          </div>
          {group.decks.length === 0 ? (
            <p className="text-muted-foreground rounded-2xl border border-dashed p-8 text-center text-sm">Chưa có kho từ nào.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.decks.map((deck, i) => (
                <BlurFade key={deck.slug} delay={0.03 * i}>
                  <DeckCard deck={deck} known={known} />
                </BlurFade>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}

function DeckCard({ deck, known }: { deck: Deck; known: Set<string> }) {
  const style = folderStyle(deck.color)
  const have = deck.terms.filter((t) => known.has(normalize(t))).length
  const done = have === deck.terms.length
  return (
    <Link
      href={`/decks/${deck.slug}`}
      className="group bg-card hover:border-primary/30 flex h-full flex-col gap-4 rounded-2xl border p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-violet-500/5"
    >
      <div className="flex items-start justify-between">
        <span
          className={cn(
            "flex size-12 items-center justify-center rounded-2xl text-2xl ring-1 ring-inset transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
            style.tile
          )}
        >
          {deck.emoji}
        </span>
        {done ? (
          <span className="flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <Check className="size-3.5" /> Đã thêm
          </span>
        ) : (
          <ArrowUpRight className="text-muted-foreground size-5 opacity-0 transition-all group-hover:opacity-100" />
        )}
      </div>
      <div>
        <h3 className="text-base font-semibold">{deck.title}</h3>
        <p className="text-muted-foreground mt-1 text-sm">{deck.description}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {deck.terms.slice(0, 6).map((t, i) => (
          <span key={i} className={cn("bg-muted rounded-full px-2.5 py-0.5 text-xs", termFont(deck.language) === "font-han" && "font-han text-sm")}>
            {t}
          </span>
        ))}
        <span className="text-muted-foreground px-1 py-0.5 text-xs">…</span>
      </div>
      <div className="mt-auto flex items-center gap-3 pt-1">
        <div className="bg-muted h-1.5 flex-1 overflow-hidden rounded-full">
          <div className={cn("h-full rounded-full", style.dot)} style={{ width: `${(have / Math.max(deck.terms.length, 1)) * 100}%` }} />
        </div>
        <span className="text-muted-foreground text-xs tabular-nums">
          {have}/{deck.terms.length} từ trong sổ
        </span>
      </div>
    </Link>
  )
}

function MyDeckCard({ folder }: { folder: FolderWithCount }) {
  const style = folderStyle(folder.color)
  return (
    <div className="bg-card flex h-full flex-col gap-3 rounded-2xl border p-4">
      <Link href={`/folders/${folder.id}`} className="group flex items-center gap-3">
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-2xl text-xl ring-1 ring-inset transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
            style.tile
          )}
        >
          {folder.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold group-hover:underline">{folder.name}</h3>
          <p className="text-muted-foreground text-sm">{folder.word_count} từ</p>
        </div>
        <ArrowUpRight className="text-muted-foreground size-4 opacity-0 transition-all group-hover:opacity-100" />
      </Link>
      <div className="mt-auto grid grid-cols-2 gap-2">
        <Button asChild variant="secondary" size="sm">
          <Link href={`/add?folder=${folder.id}`}>
            <Plus /> Thêm từ
          </Link>
        </Button>
        <Button asChild variant="secondary" size="sm">
          <Link href={`/add?folder=${folder.id}&mode=file`}>
            <FileText /> Thêm đề
          </Link>
        </Button>
      </div>
    </div>
  )
}
