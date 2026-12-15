import { BookOpenCheck, Brain, Sparkles } from "lucide-react"
import type { Metadata } from "next"

import { AuthForm } from "@/components/auth/auth-form"
import { DemoCard } from "@/components/auth/demo-card"
import { Logo } from "@/components/brand"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { DotPattern } from "@/components/ui/dot-pattern"

export const metadata: Metadata = { title: "Đăng nhập" }

const FEATURES = [
  { icon: Sparkles, text: "Dán bảng từ — AI tự điền phiên âm, nghĩa, ví dụ, collocation" },
  { icon: Brain, text: "Ôn tập ngắt quãng: nhắc đúng lúc bạn sắp quên" },
  { icon: BookOpenCheck, text: "Quiz 3 dạng: viết từ, viết nghĩa, điền vào chỗ trống" },
]

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Bảng giới thiệu */}
      <section className="relative hidden overflow-hidden bg-[oklch(0.25_0.09_285)] text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute inset-0">
          <div className="animate-blob absolute -top-24 -left-24 size-[28rem] rounded-full bg-[oklch(0.6_0.23_287)] opacity-60 blur-3xl" />
          <div className="animate-blob absolute top-1/3 -right-32 size-[26rem] rounded-full bg-[oklch(0.66_0.24_340)] opacity-50 blur-3xl [animation-delay:-6s]" />
          <div className="animate-blob absolute -bottom-32 left-1/4 size-[24rem] rounded-full bg-[oklch(0.76_0.17_55)] opacity-40 blur-3xl [animation-delay:-12s]" />
          <DotPattern className="text-white/15 [mask-image:radial-gradient(600px_circle_at_center,white,transparent)]" />
        </div>

        <div className="relative">
          <Logo className="[&_.font-display]:text-white" />
        </div>

        <div className="relative flex flex-col items-center gap-10">
          <DemoCard />
          <div className="max-w-md text-center">
            <h2 className="font-display text-4xl leading-tight font-semibold tracking-tight">
              Học từ vựng theo cách <span className="italic">não bạn thích</span>
            </h2>
          </div>
        </div>

        <ul className="relative space-y-3 text-sm text-white/85">
          {FEATURES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3">
              <span className="flex size-8 items-center justify-center rounded-lg bg-white/12 backdrop-blur">
                <Icon className="size-4" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </section>

      {/* Form */}
      <section className="bg-app-glow relative flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <Logo className="lg:invisible" />
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <AuthForm />
        </div>
        <p className="text-muted-foreground text-center text-xs">MDUC04 · tự học tiếng Anh, tiếng Trung nhẹ nhàng hơn</p>
      </section>
    </main>
  )
}
