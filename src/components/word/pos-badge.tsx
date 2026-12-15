import { posInfo } from "@/lib/ui"
import { cn } from "@/lib/utils"

export function PosBadge({ pos, className, short = false }: { pos: string; className?: string; short?: boolean }) {
  const info = posInfo(pos)
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full px-2.5 text-xs font-medium ring-1 ring-inset",
        info.className,
        className
      )}
      title={info.vi}
    >
      {short ? info.short : info.vi}
    </span>
  )
}
