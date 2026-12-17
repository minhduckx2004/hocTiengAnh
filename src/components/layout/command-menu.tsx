"use client"

import { BookMarked, Flame, GalleryVerticalEnd, GraduationCap, LayoutDashboard, Library, Moon, Sparkles, Sun, Target } from "lucide-react"
import { useTheme } from "next-themes"
import { useRouter } from "next/navigation"
import { useEffect, useState, useTransition } from "react"

import { PosBadge } from "@/components/word/pos-badge"
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command"
import { Spinner } from "@/components/ui/spinner"
import { searchWords, type SearchHit } from "@/lib/actions/words"
import { termFont } from "@/lib/lang"
import { cn } from "@/lib/utils"

import { OPEN_COMMAND_EVENT } from "./app-header"

const ACTIONS = [
  { label: "Thêm từ mới", href: "/add", icon: Sparkles },
  { label: "Ôn flashcard", href: "/flashcards", icon: GalleryVerticalEnd },
  { label: "Làm quiz", href: "/quiz", icon: Target },
  { label: "Thư viện từ", href: "/library", icon: BookMarked },
  { label: "Kho từ vựng", href: "/decks", icon: Library },
  { label: "Giáo viên AI", href: "/teacher", icon: GraduationCap },
  { label: "Từ khó", href: "/library?filter=hard", icon: Flame },
  { label: "Tổng quan", href: "/", icon: LayoutDashboard },
]

export function CommandMenu() {
  const router = useRouter()
  const { resolvedTheme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [hits, setHits] = useState<SearchHit[]>([])
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener("keydown", onKey)
    window.addEventListener(OPEN_COMMAND_EVENT, onOpen)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener(OPEN_COMMAND_EVENT, onOpen)
    }
  }, [])

  useEffect(() => {
    if (!query.trim()) return
    const id = setTimeout(() => {
      startTransition(async () => setHits(await searchWords(query)))
    }, 180)
    return () => clearTimeout(id)
  }, [query])

  const go = (href: string) => {
    setOpen(false)
    setQuery("")
    router.push(href)
  }

  const visibleHits = query.trim() ? hits : []

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Tìm kiếm" description="Tìm từ hoặc chuyển trang nhanh">
      <Command>
        <CommandInput placeholder="Gõ từ, pinyin hoặc nghĩa tiếng Việt…" value={query} onValueChange={setQuery} />
        <CommandList>
          <CommandEmpty>{pending ? <Spinner className="mx-auto" /> : "Không tìm thấy từ nào."}</CommandEmpty>
          {visibleHits.length > 0 && (
            <CommandGroup heading="Từ vựng">
              {visibleHits.map((hit) => (
                <CommandItem
                  key={hit.id}
                  value={`${hit.term} ${hit.pinyin} ${hit.meaning_vi} ${hit.id}`}
                  onSelect={() => go(`/words/${hit.id}`)}
                >
                  <span className={cn(termFont(hit.language), "text-base font-medium")}>{hit.term}</span>
                  {hit.language === "zh" && hit.pinyin && <span className="text-muted-foreground shrink-0 text-xs">{hit.pinyin}</span>}
                  <span className="text-muted-foreground truncate">{hit.meaning_vi}</span>
                  <PosBadge pos={hit.part_of_speech} short className="ml-auto h-5 px-2 text-[11px]" />
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          <CommandSeparator />
          <CommandGroup heading="Đi tới">
            {ACTIONS.map(({ label, href, icon: Icon }) => (
              <CommandItem key={href} value={label} onSelect={() => go(href)}>
                <Icon />
                {label}
              </CommandItem>
            ))}
            <CommandItem
              value="Đổi giao diện sáng tối"
              onSelect={() => {
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
                setOpen(false)
              }}
            >
              {resolvedTheme === "dark" ? <Sun /> : <Moon />}
              Đổi giao diện {resolvedTheme === "dark" ? "sáng" : "tối"}
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
