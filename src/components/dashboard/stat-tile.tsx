import type { LucideIcon } from "lucide-react"
import Link from "next/link"

import { NumberTicker } from "@/components/ui/number-ticker"
import { cn } from "@/lib/utils"

/** Ô số liệu: nhãn · giá trị · ghi chú. Màu chỉ nằm ở icon, chữ luôn dùng màu chữ. */
export function StatTile({
  label,
  value,
  note,
  icon: Icon,
  iconClassName,
  href,
}: {
  label: string
  value: number
  note?: string
  icon: LucideIcon
  iconClassName: string
  href?: string
}) {
  const body = (
    <div className="bg-card/80 hover:border-primary/30 flex h-full flex-col gap-3 rounded-2xl border p-4 transition-colors sm:p-5">
      <div className="flex items-center gap-2.5">
        <span className={cn("flex size-8 items-center justify-center rounded-lg", iconClassName)}>
          <Icon className="size-4" />
        </span>
        <span className="text-muted-foreground text-sm">{label}</span>
      </div>
      <div className="text-3xl font-semibold tracking-tight">
        {value > 0 ? <NumberTicker value={value} className="normal-nums tracking-tight text-foreground" /> : "0"}
      </div>
      {note && <p className="text-muted-foreground -mt-1 text-xs">{note}</p>}
    </div>
  )

  return href ? (
    <Link href={href} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {body}
    </Link>
  ) : (
    body
  )
}
