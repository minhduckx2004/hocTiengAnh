"use client"

import { motion } from "motion/react"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useOptimistic, useTransition } from "react"

import { setLanguage } from "@/lib/actions/lang"
import { LANG_COOKIE, LANG_LIST, LANGS, type Lang } from "@/lib/lang"
import { cn } from "@/lib/utils"

function cookieLang(): Lang {
  const match = document.cookie.match(new RegExp(`(?:^|; )${LANG_COOKIE}=([^;]*)`))
  return match?.[1] === "zh" ? "zh" : "en"
}

/** Công tắc Anh ↔ Trung trên thanh đầu trang. */
export function LangSwitch({ lang }: { lang: Lang }) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [current, setCurrent] = useOptimistic(lang)

  const change = (next: Lang) => {
    if (next === current) return
    startTransition(async () => {
      setCurrent(next)
      // Trang folder / từ thuộc về một ngôn ngữ cụ thể → rời khỏi đó trước khi đổi
      if (pathname.startsWith("/folders/") || pathname.startsWith("/words/")) router.push("/")
      await setLanguage(next)
    })
  }

  return (
    <div
      role="radiogroup"
      aria-label="Ngôn ngữ đang học"
      className={cn("bg-muted/70 relative flex h-9 shrink-0 items-center rounded-full p-0.5 ring-1 ring-border/60 ring-inset", pending && "opacity-80")}
    >
      {LANG_LIST.map((code) => {
        const active = code === current
        return (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={active}
            title={LANGS[code].label}
            onClick={() => change(code)}
            className={cn(
              "relative z-10 flex h-8 min-w-10 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:min-w-0 sm:px-3",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {active && (
              <motion.span
                layoutId="lang-pill"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
                className="bg-background absolute inset-0 -z-10 rounded-full shadow-sm ring-1 ring-black/5 dark:ring-white/10"
              />
            )}
            <span className={cn(code === "zh" && "font-han text-sm leading-none")}>{LANGS[code].short}</span>
            <span className="hidden lg:inline">{code === "en" ? "Anh" : "Trung"}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Khung giữ chỗ khi đang tải (cùng kích thước, không bấm được). */
export function LangSwitchFallback() {
  return <div aria-hidden className="bg-muted/70 h-9 w-[5.25rem] shrink-0 rounded-full lg:w-[8.5rem]" />
}

/**
 * Mở một folder / từ thuộc ngôn ngữ khác (link cũ, bookmark…) → tự chuyển sang ngôn ngữ đó
 * để thanh bên, quiz và flashcard khớp với nội dung đang xem.
 */
export function LangSync({ lang }: { lang: Lang }) {
  useEffect(() => {
    if (cookieLang() !== lang) void setLanguage(lang)
  }, [lang])
  return null
}
