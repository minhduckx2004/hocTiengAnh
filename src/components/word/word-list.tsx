"use client"

import { motion } from "motion/react"
import { CheckSquare, FolderInput, LayoutGrid, List, Search, Square, Trash2, X } from "lucide-react"
import { useMemo, useState, useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { deleteWords, moveWords } from "@/lib/actions/words"
import { readingOf, termFont } from "@/lib/lang"
import { accentOf } from "@/lib/speech"
import { normalize, stripDiacritics } from "@/lib/text"
import { SRS_STATE, type Folder, type Word } from "@/lib/types"
import { cn } from "@/lib/utils"

import { PosBadge } from "./pos-badge"
import { SpeakButton } from "./speak-button"
import { WordActions } from "./word-actions"
import { WordBody, WordHeader } from "./word-detail"

function statusOf(word: Word) {
  if (word.is_hard) return { label: "Từ khó", className: "bg-orange-500" }
  if (word.srs_state === SRS_STATE.New) return { label: "Mới", className: "bg-sky-500" }
  if (word.stability >= 21) return { label: "Đã thuộc", className: "bg-emerald-500" }
  if (word.srs_state === SRS_STATE.Review) return { label: "Đang nhớ", className: "bg-violet-500" }
  return { label: "Đang học", className: "bg-amber-500" }
}

export function WordList({
  words,
  folders,
  emptyTitle = "Chưa có từ nào",
  emptyText = "Bấm “Thêm từ mới” để dán bảng từ vựng của bạn.",
}: {
  words: Word[]
  folders: Folder[]
  emptyTitle?: string
  emptyText?: string
}) {
  const [query, setQuery] = useState("")
  const [view, setView] = useState<"grid" | "list">("grid")
  const [openId, setOpenId] = useState<string | null>(null)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [, startTransition] = useTransition()

  const folderName = useMemo(() => new Map(folders.map((f) => [f.id, `${f.emoji} ${f.name}`])), [folders])

  const filtered = useMemo(() => {
    const q = stripDiacritics(normalize(query))
    if (!q) return words
    return words.filter((w) =>
      stripDiacritics(normalize(`${w.term} ${w.traditional} ${w.pinyin} ${w.han_viet} ${w.meaning_vi} ${w.tags.join(" ")}`)).includes(q)
    )
  }, [words, query])

  const openWord = words.find((w) => w.id === openId) ?? null

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const bulkMove = (folderId: string | null) =>
    startTransition(async () => {
      const res = await moveWords([...selected], folderId)
      if (res.ok) {
        toast.success(`Đã chuyển ${selected.size} từ`)
        setSelected(new Set())
        setSelecting(false)
      } else toast.error(res.error)
    })

  const bulkDelete = () =>
    startTransition(async () => {
      if (!confirm(`Xoá ${selected.size} từ đã chọn?`)) return
      const res = await deleteWords([...selected])
      if (res.ok) {
        toast.success(`Đã xoá ${selected.size} từ`)
        setSelected(new Set())
        setSelecting(false)
      } else toast.error(res.error)
    })

  if (!words.length) {
    return (
      <Empty className="rounded-3xl border border-dashed py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">📭</EmptyMedia>
          <EmptyTitle>{emptyTitle}</EmptyTitle>
          <EmptyDescription>{emptyText}</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <InputGroup className="h-10 max-w-sm flex-1 rounded-full">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput placeholder={`Lọc trong ${words.length} từ…`} value={query} onChange={(e) => setQuery(e.target.value)} />
        </InputGroup>
        <Button
          variant={selecting ? "secondary" : "ghost"}
          size="sm"
          onClick={() => {
            setSelecting((s) => !s)
            setSelected(new Set())
          }}
        >
          {selecting ? <X /> : <CheckSquare />} {selecting ? "Huỷ chọn" : "Chọn nhiều"}
        </Button>
        <ToggleGroup type="single" value={view} onValueChange={(v) => v && setView(v as typeof view)} variant="outline" size="sm" className="ml-auto">
          <ToggleGroupItem value="grid" aria-label="Dạng lưới">
            <LayoutGrid />
          </ToggleGroupItem>
          <ToggleGroupItem value="list" aria-label="Dạng danh sách">
            <List />
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {selecting && selected.size > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-primary/8 border-primary/20 flex flex-wrap items-center gap-2 rounded-2xl border px-4 py-2.5"
        >
          <span className="text-sm font-medium">Đã chọn {selected.size} từ</span>
          <div className="ml-auto flex gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">
                  <FolderInput /> Chuyển folder
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto">
                <DropdownMenuItem onClick={() => bulkMove(null)}>📥 Chưa phân loại</DropdownMenuItem>
                {folders.map((f) => (
                  <DropdownMenuItem key={f.id} onClick={() => bulkMove(f.id)}>
                    {f.emoji} {f.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="sm" variant="destructive" onClick={bulkDelete}>
              <Trash2 /> Xoá
            </Button>
          </div>
        </motion.div>
      )}

      {filtered.length === 0 ? (
        <p className="text-muted-foreground py-10 text-center text-sm">Không có từ nào khớp “{query}”.</p>
      ) : view === "grid" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((word, i) => {
            const status = statusOf(word)
            const isSelected = selected.has(word.id)
            return (
              <motion.div
                key={word.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 12) * 0.025 }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => (selecting ? toggle(word.id) : setOpenId(word.id))}
                  onKeyDown={(e) => e.key === "Enter" && (selecting ? toggle(word.id) : setOpenId(word.id))}
                  className={cn(
                    "group bg-card hover:border-primary/30 relative flex h-full cursor-pointer flex-col rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-violet-500/5",
                    isSelected && "border-primary ring-primary/30 ring-2"
                  )}
                >
                  <div className="flex items-start gap-2">
                    {selecting && (
                      <span className="text-primary mt-1">{isSelected ? <CheckSquare className="size-4" /> : <Square className="size-4" />}</span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={cn("size-2 shrink-0 rounded-full", status.className)} title={status.label} />
                        <h3 className={cn(termFont(word.language), "truncate text-xl font-semibold")}>{word.term}</h3>
                      </div>
                      <p className={cn("text-muted-foreground mt-0.5 truncate text-sm", word.language === "zh" ? "pinyin" : "ipa")}>
                        {readingOf(word)}
                      </p>
                    </div>
                    <div className="flex items-center opacity-70 transition group-hover:opacity-100">
                      <SpeakButton
                        text={word.term}
                        accent={accentOf(word.language)}
                        audioUrl={word.audio_uk}
                        label=""
                        size="sm"
                        className="w-7 justify-center px-0"
                      />
                      {!selecting && <WordActions word={word} folders={folders} />}
                    </div>
                  </div>
                  <p className="mt-3 line-clamp-2 font-medium">{word.meaning_vi}</p>
                  <div className="mt-auto flex items-center gap-2 pt-3">
                    <PosBadge pos={word.part_of_speech} short className="h-5 px-2 text-[11px]" />
                    {word.folder_id && folderName.get(word.folder_id) && (
                      <span className="text-muted-foreground truncate text-xs">{folderName.get(word.folder_id)}</span>
                    )}
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>
      ) : (
        <div className="bg-card divide-y overflow-hidden rounded-2xl border">
          {filtered.map((word) => {
            const status = statusOf(word)
            const isSelected = selected.has(word.id)
            return (
              <div
                key={word.id}
                role="button"
                tabIndex={0}
                onClick={() => (selecting ? toggle(word.id) : setOpenId(word.id))}
                onKeyDown={(e) => e.key === "Enter" && (selecting ? toggle(word.id) : setOpenId(word.id))}
                className={cn("hover:bg-muted/50 flex cursor-pointer items-center gap-3 px-4 py-3 transition", isSelected && "bg-primary/8")}
              >
                {selecting && (
                  <span className="text-primary">{isSelected ? <CheckSquare className="size-4" /> : <Square className="size-4" />}</span>
                )}
                <span className={cn("size-2 shrink-0 rounded-full", status.className)} title={status.label} />
                <span className={cn(termFont(word.language), "w-32 shrink-0 truncate text-lg font-semibold sm:w-44")}>{word.term}</span>
                <PosBadge pos={word.part_of_speech} short className="hidden h-5 px-2 text-[11px] sm:inline-flex" />
                <span
                  className={cn(
                    "text-muted-foreground hidden w-36 shrink-0 truncate text-sm md:inline",
                    word.language === "zh" ? "pinyin" : "ipa"
                  )}
                >
                  {readingOf(word)}
                </span>
                <span className="min-w-0 flex-1 truncate">{word.meaning_vi}</span>
                {!selecting && <WordActions word={word} folders={folders} />}
              </div>
            )
          })}
        </div>
      )}

      <Sheet open={!!openWord} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-xl">
          {openWord && (
            <>
              <SheetHeader className="sr-only">
                <SheetTitle>{openWord.term}</SheetTitle>
                <SheetDescription>{openWord.meaning_vi}</SheetDescription>
              </SheetHeader>
              <div className="space-y-8 p-6 pt-10">
                <WordHeader word={openWord} />
                <div className="flex gap-2">
                  <WordActions word={openWord} folders={folders} variant="buttons" onDeleted={() => setOpenId(null)} />
                </div>
                <WordBody word={openWord} personalNote={openWord.personal_note} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
