"use client"

import { Search } from "lucide-react"

import { Kbd, KbdGroup } from "@/components/ui/kbd"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

import { ThemeToggle } from "./theme-toggle"

export const OPEN_COMMAND_EVENT = "lexi:open-command"

export function AppHeader({ langSwitch }: { langSwitch?: React.ReactNode }) {
  return (
    <header className="bg-background/70 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b px-3 backdrop-blur-xl sm:px-4 md:rounded-t-xl">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-5" />
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_COMMAND_EVENT))}
        className="bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground flex h-9 w-full max-w-md items-center gap-2 rounded-full px-3.5 text-sm transition"
      >
        <Search className="size-4" />
        <span className="flex-1 truncate text-left">Tìm từ…<span className="hidden sm:inline"> trong sổ của bạn</span></span>
        <KbdGroup className="hidden sm:inline-flex">
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
      </button>
      <div className="ml-auto flex items-center gap-1.5">
        {langSwitch}
        <ThemeToggle />
      </div>
    </header>
  )
}
