import { Skeleton } from "@/components/ui/skeleton"

/**
 * Skeleton cho từng loại trang. Mỗi segment con trong (app) có loading.tsx riêng để chuyển trang
 * giữa các trang anh em (ví dụ /library → /quiz) hiện skeleton ngay, không phải chờ dữ liệu.
 */

function Heading({ action = false }: { action?: boolean }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="space-y-2">
        <Skeleton className="h-10 w-56 rounded-xl" />
        <Skeleton className="h-4 w-40" />
      </div>
      {action && <Skeleton className="hidden h-10 w-48 rounded-full sm:block" />}
    </div>
  )
}

export function GridPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Đang tải">
      <Heading />
      <div className="flex gap-2">
        {["w-20", "w-24", "w-16", "w-20"].map((w, i) => (
          <Skeleton key={i} className={`h-9 rounded-full ${w}`} />
        ))}
      </div>
      <Skeleton className="h-10 w-full max-w-sm rounded-full" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}

export function StudyPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Đang tải">
      <Heading action />
      <div className="mx-auto w-full max-w-2xl space-y-4">
        <Skeleton className="h-2 w-full rounded-full" />
        <Skeleton className="h-[min(440px,56dvh)] min-h-[340px] w-full rounded-[2rem]" />
        <Skeleton className="h-14 w-full rounded-2xl" />
      </div>
    </div>
  )
}

export function AddPageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Đang tải">
      <div className="space-y-3">
        <Skeleton className="h-12 w-full max-w-xl rounded-xl" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Skeleton className="h-80 rounded-3xl lg:h-[34rem]" />
        <div className="space-y-4">
          <Skeleton className="h-28 rounded-3xl" />
          <Skeleton className="h-48 rounded-3xl" />
          <Skeleton className="h-12 rounded-full" />
        </div>
      </div>
    </div>
  )
}

export function DetailPageSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6" aria-busy="true" aria-label="Đang tải">
      <Skeleton className="h-5 w-24" />
      <div className="space-y-3">
        <Skeleton className="h-6 w-28 rounded-full" />
        <Skeleton className="h-14 w-64 rounded-xl" />
        <Skeleton className="h-8 w-72 rounded-full" />
      </div>
      <Skeleton className="h-24 w-full rounded-2xl" />
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-20 rounded-2xl" />
        ))}
      </div>
    </div>
  )
}
