import { Check, Flame } from "lucide-react"

import { cn } from "@/lib/utils"

type Day = { date: string; label: string; active: boolean; count: number }

/** Chuỗi ngày học + 7 ngày gần nhất (ô đánh dấu, có nhãn thứ và số lượt). */
export function StreakWeek({ streak, week, activeToday }: { streak: number; week: Day[]; activeToday: boolean }) {
  return (
    <div className="bg-background/60 rounded-2xl border p-4 backdrop-blur sm:p-5">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex size-10 items-center justify-center rounded-xl",
            streak > 0 ? "bg-orange-500/15 text-orange-500" : "bg-muted text-muted-foreground"
          )}
        >
          <Flame className={cn("size-5", streak > 0 && "fill-orange-500/30")} />
        </span>
        <div>
          <p className="text-lg leading-tight font-semibold">{streak} ngày liên tiếp</p>
          <p className="text-muted-foreground text-xs">
            {activeToday ? "Hôm nay bạn đã học rồi, tuyệt!" : streak > 0 ? "Học hôm nay để giữ chuỗi nhé" : "Bắt đầu chuỗi ngày học đầu tiên"}
          </p>
        </div>
      </div>
      <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Hoạt động 7 ngày gần nhất">
        {week.map((day, i) => {
          const isToday = i === week.length - 1
          return (
            <li key={day.date} className="flex flex-col items-center gap-1.5">
              <span
                title={`${day.date}: ${day.count} lượt ôn/quiz`}
                aria-label={`${day.label} ${day.date}: ${day.active ? `${day.count} lượt` : "không học"}`}
                className={cn(
                  "flex size-8 items-center justify-center rounded-lg transition",
                  day.active ? "bg-brand-gradient text-white shadow-sm" : "bg-muted",
                  isToday && !day.active && "ring-primary/50 ring-2 ring-dashed ring-offset-0"
                )}
              >
                {day.active && <Check className="size-4" strokeWidth={3} />}
              </span>
              <span className={cn("text-[11px]", isToday ? "text-foreground font-semibold" : "text-muted-foreground")}>
                {isToday ? "Nay" : day.label}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
