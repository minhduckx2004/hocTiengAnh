"use client"

import { BookMarked, GalleryVerticalEnd, LayoutDashboard, Plus, Target } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const ITEMS = [
  { href: "/", label: "Trang chủ", icon: LayoutDashboard },
  { href: "/flashcards", label: "Ôn tập", icon: GalleryVerticalEnd },
  { href: "/add", label: "Thêm", icon: Plus, primary: true },
  { href: "/quiz", label: "Quiz", icon: Target },
  { href: "/library", label: "Thư viện", icon: BookMarked },
]

/** Thanh điều hướng dưới đáy cho điện thoại (ẩn trên màn hình lớn). */
export function MobileNav() {
  return <MobileNavView pathname={usePathname()} />
}

/** Bản không đọc URL — dùng làm fallback khi đang tải. */
export function MobileNavView({ pathname }: { pathname: string }) {
  return (
    <nav
      className="card-glass fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
      aria-label="Điều hướng chính"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5 items-center px-2">
        {ITEMS.map(({ href, label, icon: Icon, primary }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href)
          if (primary) {
            return (
              <li key={href} className="flex justify-center">
                <Link
                  href={href}
                  aria-label={label}
                  className="bg-brand-gradient -mt-6 flex size-14 items-center justify-center rounded-2xl text-white shadow-lg shadow-violet-500/40 transition active:scale-95"
                >
                  <Icon className="size-6" strokeWidth={2.5} />
                </Link>
              </li>
            )
          }
          return (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-1 rounded-xl text-[11px] transition active:scale-95",
                  active ? "text-primary font-semibold" : "text-muted-foreground"
                )}
              >
                <Icon className={cn("size-5", active && "fill-primary/15")} />
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
