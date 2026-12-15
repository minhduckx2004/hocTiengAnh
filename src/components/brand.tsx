import { cn } from "@/lib/utils"

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "bg-brand-gradient relative inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-white shadow-lg shadow-violet-500/25",
        className
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 4v12.5a3.5 3.5 0 0 0 3.5 3.5H19" />
        <path d="M14.5 4.5 16 8l3.5 1.5L16 11l-1.5 3.5L13 11 9.5 9.5 13 8z" fill="currentColor" stroke="none" />
      </svg>
    </span>
  )
}

export function Logo({ className, showTagline = false }: { className?: string; showTagline?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="font-display text-xl font-semibold tracking-tight">MDUC04</span>
        {showTagline && <span className="text-muted-foreground mt-1 text-[11px]">sổ từ vựng thông minh</span>}
      </span>
    </span>
  )
}
