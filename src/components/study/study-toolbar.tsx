"use client"

import { cn } from "cn"
import { usePathname, useRouter, useSearchParams } from "next/navigation"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { Folder } from "@/lib/types"

const ALL = "__all__"
export const HARD = "__hard__"

/** Chọn phạm vi ôn/quiz: tất cả, một folder, hoặc “Từ khó”. */
export function ScopeSelect({ folders, allowHard = false, className }: { folders: Folder[]; allowHard?: boolean; className?: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const value = params.get("hard") === "1" ? HARD : (params.get("folder") ?? ALL)

  return (
    <Select
      value={value}
      onValueChange={(v) => {
        const next = new URLSearchParams(params.toString())
        next.delete("folder")
        next.delete("hard")
        if (v === HARD) next.set("hard", "1")
        else if (v !== ALL) next.set("folder", v)
        router.push(`${pathname}?${next.toString()}`)
      }}
    >
      <SelectTrigger className={cn("h-10 min-w-48 rounded-full", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>🗂️ Tất cả từ</SelectItem>
        {allowHard && <SelectItem value={HARD}>🔥 Từ khó</SelectItem>}
        {folders.map((f) => (
          <SelectItem key={f.id} value={f.id}>
            {f.emoji} {f.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
