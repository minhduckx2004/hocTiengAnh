"use client"

import { ArrowUpRight } from "lucide-react"
import Link from "next/link"
import { useTheme } from "next-themes"

import { MagicCard } from "@/components/ui/magic-card"
import type { FolderWithCount } from "@/lib/types"
import { folderStyle } from "@/lib/ui"
import { cn } from "@/lib/utils"

export function FolderCard({ folder, subCount = 0 }: { folder: FolderWithCount; subCount?: number }) {
  const { resolvedTheme } = useTheme()
  const style = folderStyle(folder.color)

  return (
    <Link href={`/folders/${folder.id}`} className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <MagicCard
        className="rounded-2xl"
        gradientColor={resolvedTheme === "dark" ? "#2a2342" : "#f1ecff"}
        gradientFrom={style.glow}
        gradientTo="#ec4899"
      >
        <div className="flex h-full flex-col gap-4 p-5">
          <div className="flex items-start justify-between">
            <span
              className={cn(
                "flex size-12 items-center justify-center rounded-2xl text-2xl ring-1 ring-inset transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
                style.tile
              )}
            >
              {folder.emoji}
            </span>
            <ArrowUpRight className="text-muted-foreground size-5 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
          </div>
          <div>
            <h3 className="truncate text-base font-semibold">{folder.name}</h3>
            <p className="text-muted-foreground mt-1 text-sm">
              {folder.word_count} từ{subCount > 0 && ` · ${subCount} folder con`}
            </p>
          </div>
        </div>
      </MagicCard>
    </Link>
  )
}
