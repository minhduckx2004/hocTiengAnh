import { DefaultScheduler, Rating } from "ts-fsrs"

/**
 * Lịch ôn tập ngắt quãng (FSRS — cùng họ thuật toán với Anki).
 * Từ mới: Quên → 1 phút, Khó → ~5 phút, Nhớ → 10 phút, Dễ → vài tuần.
 * Sau khi "tốt nghiệp" các bước học, khoảng cách giãn ra theo trí nhớ.
 */
const schedulerPromise = DefaultScheduler({
  enableFuzz: true,
  enableShortTerm: true,
  learningSteps: ["1m", "10m"],
  relearningSteps: ["10m"],
  allowModelOverride: false,
  desiredRetention: 0.9,
})

export type Grade = 1 | 2 | 3 | 4
export const GRADES: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[]

type SchedulerCard = ReturnType<Awaited<typeof schedulerPromise>["newCard"]>
export type StoredCard = Record<string, unknown>

function revive(card: StoredCard): SchedulerCard {
  return {
    ...card,
    dueAt: new Date(card.dueAt as string),
    lastReviewAt: card.lastReviewAt ? new Date(card.lastReviewAt as string) : null,
  } as unknown as SchedulerCard
}

function serialize(card: SchedulerCard): StoredCard {
  return JSON.parse(JSON.stringify(card)) as StoredCard
}

async function cardFor(stored: StoredCard | null, now: Date) {
  const scheduler = await schedulerPromise
  return stored ? revive(stored) : scheduler.newCard({ now })
}

/** Áp dụng một lần chấm điểm, trả về thẻ mới + các cột phụ để lưu DB. */
export async function reviewCard(stored: StoredCard | null, grade: Grade, now = new Date()) {
  const scheduler = await schedulerPromise
  const card = await cardFor(stored, now)
  const { card: next } = scheduler.review({ card, grade, now })
  return {
    srs: serialize(next),
    due_at: next.dueAt.toISOString(),
    srs_state: next.state as number,
    stability: next.stability,
    lapses: next.lapses,
    review_count: next.reps,
    last_reviewed_at: now.toISOString(),
  }
}

/** Xem trước lần ôn kế tiếp cho từng mức (để hiện "10 phút", "3 ngày"... trên nút). */
export async function previewIntervals(stored: StoredCard | null, now = new Date()) {
  const scheduler = await schedulerPromise
  const card = await cardFor(stored, now)
  const result = {} as Record<Grade, number>
  for (const item of scheduler.preview({ card, now })) {
    result[item.grade as Grade] = item.card.dueAt.getTime() - now.getTime()
  }
  return result
}

export function formatInterval(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60000))
  if (minutes < 60) return `${minutes} phút`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} giờ`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days} ngày`
  const months = Math.round(days / 30)
  if (months < 12) return `${months} tháng`
  return `${(days / 365).toFixed(1)} năm`
}

export { SRS_STATE } from "./types"
