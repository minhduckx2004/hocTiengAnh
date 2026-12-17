"use client"

import confetti from "canvas-confetti"
import { Check, ChevronDown, Plus } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Spinner } from "@/components/ui/spinner"
import { addDeck } from "@/lib/actions/decks"

const STEPS = [20, 50, 100, 200]

export function AddDeckButton({ slug, missing, total }: { slug: string; missing: number; total: number }) {
  const router = useRouter()
  const [pending, start] = useTransition()

  if (missing === 0) {
    return (
      <Button variant="outline" disabled className="h-11">
        <Check /> Đã có đủ {total} từ trong sổ
      </Button>
    )
  }

  const add = (count: number) =>
    start(async () => {
      const res = await addDeck(slug, count)
      if (!res.ok) return void toast.error(res.error)
      const { added, remaining, folderId } = res.data!
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, colors: ["#8b5cf6", "#ec4899", "#f59e0b", "#10b981"] })
      toast.success(`Đã thêm ${added} từ vào sổ 🎉`, {
        description: remaining ? `Còn ${remaining} từ nữa, quay lại kho để thêm tiếp.` : undefined,
      })
      router.push(`/folders/${folderId}`)
    })

  const steps = STEPS.filter((n) => n < missing)

  return (
    <div className="flex">
      <Button
        size="lg"
        className={
          "bg-brand-gradient h-11 border-0 text-white shadow-lg shadow-violet-500/25 hover:opacity-95 " +
          (steps.length ? "rounded-r-none" : "")
        }
        disabled={pending}
        onClick={() => add(0)}
      >
        {pending ? <Spinner /> : <Plus />} {missing === total ? `Thêm cả ${total} từ vào sổ` : `Thêm ${missing} từ còn thiếu`}
      </Button>
      {steps.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="lg"
              disabled={pending}
              aria-label="Thêm ít hơn"
              className="bg-brand-gradient h-11 rounded-l-none border-0 border-l border-white/25 px-3 text-white shadow-lg shadow-violet-500/25 hover:opacity-95"
            >
              <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">Thêm dần, từ thông dụng nhất trước</DropdownMenuLabel>
            {steps.map((n) => (
              <DropdownMenuItem key={n} onSelect={() => add(n)}>
                <Plus /> Thêm {n} từ tiếp theo
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
