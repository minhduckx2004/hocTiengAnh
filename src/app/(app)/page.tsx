import { BookMarked, Flame, GalleryVerticalEnd, GraduationCap, Sparkles, Target } from "lucide-react"
import Link from "next/link"

import { StatTile } from "@/components/dashboard/stat-tile"
import { StreakWeek } from "@/components/dashboard/streak-week"
import { FolderCard } from "@/components/folders/folder-card"
import { NewFolderButton } from "@/components/folders/new-folder-button"
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text"
import { BlurFade } from "@/components/ui/blur-fade"
import { BorderBeam } from "@/components/ui/border-beam"
import { Button } from "@/components/ui/button"
import { DotPattern } from "@/components/ui/dot-pattern"
import { ShimmerButton } from "@/components/ui/shimmer-button"
import { getDashboardStats, getFolders, getLang, getUser } from "@/lib/data"
import { LANGS, type Lang } from "@/lib/lang"
import { greeting } from "@/lib/ui"
import { cn } from "@/lib/utils"

export default async function DashboardPage() {
  const [user, stats, folders, lang] = await Promise.all([getUser(), getDashboardStats(), getFolders(), getLang()])
  const name = user.email.split("@")[0]
  const rootFolders = folders.filter((f) => !f.parent_id)
  const subCount = (id: string) => folders.filter((f) => f.parent_id === id).length

  if (stats.total === 0) {
    return <Onboarding name={name} lang={lang} />
  }

  return (
    <div className="space-y-8">
      <BlurFade>
        <section className="bg-card relative overflow-hidden rounded-3xl border p-6 shadow-sm sm:p-8">
          <DotPattern className="text-primary/15 [mask-image:radial-gradient(420px_circle_at_85%_20%,white,transparent)]" />
          <BorderBeam size={140} duration={9} colorFrom="var(--brand-1)" colorTo="var(--brand-2)" />
          <div className="relative grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <AnimatedShinyText className="mx-0 text-sm font-medium">
                {greeting()}, {name} 👋
              </AnimatedShinyText>
              <div className="mt-3 flex items-end gap-3">
                <span className="text-6xl leading-none font-semibold tracking-tight sm:text-7xl">{stats.dueNow}</span>
                <span className="text-muted-foreground pb-1.5 text-lg leading-snug">
                  thẻ {LANGS[lang].learner} đang chờ
                  <br />
                  bạn ôn hôm nay
                </span>
              </div>
              <p className="text-muted-foreground mt-4 max-w-md text-sm">
                {stats.dueNow > 0
                  ? "Ôn đúng lúc sắp quên giúp từ vựng vào trí nhớ dài hạn. Chỉ mất vài phút thôi!"
                  : "Bạn đã ôn hết thẻ hôm nay 🎉 Làm một bài quiz để củng cố thêm nhé."}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {stats.dueNow > 0 ? (
                  <Link href="/flashcards">
                    <ShimmerButton className="h-11 px-6 text-sm font-semibold" background="linear-gradient(120deg, oklch(0.54 0.22 287), oklch(0.6 0.24 330))">
                      <GalleryVerticalEnd className="mr-2 size-4" /> Bắt đầu ôn ngay
                    </ShimmerButton>
                  </Link>
                ) : null}
                <Button asChild size="lg" variant={stats.dueNow > 0 ? "outline" : "default"} className="h-11">
                  <Link href="/quiz">
                    <Target /> Làm quiz
                  </Link>
                </Button>
              </div>
            </div>
            <StreakWeek streak={stats.streak} week={stats.week} activeToday={stats.activeToday} />
          </div>
        </section>
      </BlurFade>

      <BlurFade delay={0.08}>
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Số liệu từ vựng">
          <StatTile label="Tổng số từ" value={stats.total} icon={BookMarked} iconClassName="bg-violet-500/12 text-violet-600 dark:text-violet-300" href="/library" />
          <StatTile label="Từ mới chưa học" value={stats.newCount} icon={Sparkles} iconClassName="bg-sky-500/12 text-sky-600 dark:text-sky-300" href="/library?filter=new" />
          <StatTile label="Đã thuộc" value={stats.mastered} note="nhớ chắc ≥ 3 tuần" icon={GraduationCap} iconClassName="bg-emerald-500/12 text-emerald-600 dark:text-emerald-300" />
          <StatTile label="Từ khó" value={stats.hard} note="hay sai, cần ôn thêm" icon={Flame} iconClassName="bg-orange-500/12 text-orange-600 dark:text-orange-300" href="/library?filter=hard" />
        </section>
      </BlurFade>

      <BlurFade delay={0.14}>
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Folder {LANGS[lang].learner}</h2>
            <NewFolderButton folders={folders} />
          </div>
          {rootFolders.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {rootFolders.map((folder) => (
                <FolderCard key={folder.id} folder={folder} subCount={subCount(folder.id)} />
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground rounded-2xl border border-dashed p-6 text-center text-sm">
              Chưa có folder nào. Tạo folder để chia từ vựng theo chủ đề nhé.
            </p>
          )}
        </section>
      </BlurFade>
    </div>
  )
}

function Onboarding({ name, lang }: { name: string; lang: Lang }) {
  const steps =
    lang === "zh"
      ? [
          { icon: Sparkles, title: "Dán bảng từ", text: "Copy từ Excel, Notion, Word… dạng “汉字 | nghĩa”." },
          { icon: BookMarked, title: "AI điền giúp", text: "Pinyin, Hán Việt, HSK, ví dụ, từ liên quan, cụm từ." },
          { icon: GalleryVerticalEnd, title: "Ôn mỗi ngày", text: "Flashcard ngắt quãng + quiz 3 dạng." },
        ]
      : [
          { icon: Sparkles, title: "Dán bảng từ", text: "Copy từ Excel, Notion, Word… dạng “từ | nghĩa”." },
          { icon: BookMarked, title: "AI điền giúp", text: "Phiên âm, ví dụ, họ từ, đồng/trái nghĩa, collocation." },
          { icon: GalleryVerticalEnd, title: "Ôn mỗi ngày", text: "Flashcard ngắt quãng + quiz 3 dạng." },
        ]
  return (
    <BlurFade>
      <section className="bg-card relative overflow-hidden rounded-3xl border p-8 text-center shadow-sm sm:p-14">
        <DotPattern className="text-primary/15 [mask-image:radial-gradient(520px_circle_at_center,white,transparent)]" />
        <BorderBeam size={160} duration={10} colorFrom="var(--brand-1)" colorTo="var(--brand-3)" />
        <div className="relative mx-auto max-w-2xl">
          <p className="text-muted-foreground text-sm">Xin chào {name} 👋</p>
          <h1 className="font-display mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
            Sổ từ {LANGS[lang].learner} của bạn <span className="text-brand-gradient italic">đang chờ</span> những từ đầu tiên
          </h1>
          <p className="text-muted-foreground mt-3 text-sm">
            Đổi ngôn ngữ học bằng nút <b className="text-foreground">EN / 中</b> ở góc trên.
          </p>
          <div className="mt-10 grid gap-4 text-left sm:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="bg-background/70 rounded-2xl border p-4">
                <span className={cn("bg-primary/10 text-primary flex size-9 items-center justify-center rounded-xl")}>
                  <Icon className="size-4" />
                </span>
                <p className="mt-3 font-semibold">
                  {i + 1}. {title}
                </p>
                <p className="text-muted-foreground mt-1 text-sm">{text}</p>
              </div>
            ))}
          </div>
          <Link href="/add" className="mt-10 inline-block">
            <ShimmerButton className="h-12 px-8 text-base font-semibold" background="linear-gradient(120deg, oklch(0.54 0.22 287), oklch(0.6 0.24 330))">
              <Sparkles className="mr-2 size-4" /> Thêm từ vựng đầu tiên
            </ShimmerButton>
          </Link>
        </div>
      </section>
    </BlurFade>
  )
}
