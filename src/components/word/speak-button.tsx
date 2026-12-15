"use client"

import { Volume2 } from "lucide-react"
import { useState } from "react"

import { speak, type Accent } from "@/lib/speech"
import { cn } from "@/lib/utils"

const ACCENT_NAMES: Record<Accent, string> = { uk: "Anh-Anh", us: "Anh-Mỹ", zh: "tiếng Trung" }

export function SpeakButton({
  text,
  accent = "uk",
  audioUrl,
  label,
  className,
  size = "md",
}: {
  text: string
  accent?: Accent
  audioUrl?: string | null
  label?: string
  className?: string
  size?: "sm" | "md" | "lg"
}) {
  const [playing, setPlaying] = useState(false)

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        speak(text, accent, audioUrl)
        setPlaying(true)
        setTimeout(() => setPlaying(false), 900)
      }}
      className={cn(
        "group/speak inline-flex items-center gap-1.5 rounded-full text-xs font-medium transition-all",
        "bg-primary/10 text-primary hover:bg-primary/18 active:scale-95",
        size === "sm" && "h-7 px-2",
        size === "md" && "h-8 px-2.5",
        size === "lg" && "h-10 px-3.5 text-sm",
        className
      )}
      aria-label={`Phát âm ${ACCENT_NAMES[accent]}: ${text}`}
    >
      <Volume2 className={cn("size-4 transition-transform", playing && "animate-pulse scale-110")} />
      {label ?? (accent === "zh" ? "" : accent.toUpperCase())}
    </button>
  )
}
