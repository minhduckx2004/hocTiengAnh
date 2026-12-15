import type { Lang } from "@/lib/types"
import { cn } from "@/lib/utils"

import { SpeakButton } from "./speak-button"

type PronounceableWord = {
  term: string
  language?: Lang
  ipa_uk?: string
  ipa_us?: string
  audio_uk?: string | null
  audio_us?: string | null
  pinyin?: string
  han_viet?: string
}

/**
 * Cách đọc của từ kèm nút phát âm.
 * - Tiếng Anh: IPA Anh-Anh (+ Anh-Mỹ ở bản đầy đủ)
 * - Tiếng Trung: pinyin (+ âm Hán Việt ở bản đầy đủ)
 */
export function Pronunciation({
  word,
  compact = false,
  className,
  size = "md",
}: {
  word: PronounceableWord
  compact?: boolean
  className?: string
  size?: "sm" | "md" | "lg"
}) {
  if (word.language === "zh") {
    return (
      <span className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
        <span className="flex items-center gap-2">
          <SpeakButton text={word.term} accent="zh" size={size} className="aspect-square justify-center px-0" />
          {word.pinyin && <span className={cn("pinyin text-foreground/80 font-medium", !compact && "text-lg")}>{word.pinyin}</span>}
        </span>
        {!compact && word.han_viet && (
          <span className="text-muted-foreground flex items-center gap-1.5 text-sm">
            <span className="bg-muted rounded-md px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase">Hán Việt</span>
            <span className="font-medium tracking-wide uppercase">{word.han_viet}</span>
          </span>
        )}
      </span>
    )
  }

  return (
    <span className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      {(word.ipa_uk || compact) && (
        <span className="flex items-center gap-2">
          <SpeakButton text={word.term} accent="uk" audioUrl={word.audio_uk} size={size} />
          {word.ipa_uk && <span className="ipa text-muted-foreground">{word.ipa_uk}</span>}
        </span>
      )}
      {!compact && word.ipa_us && (
        <span className="flex items-center gap-2">
          <SpeakButton text={word.term} accent="us" audioUrl={word.audio_us} size={size} />
          <span className="ipa text-muted-foreground">{word.ipa_us}</span>
        </span>
      )}
    </span>
  )
}
