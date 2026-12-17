"use client"

import { Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { deleteTeacherDocument } from "@/lib/actions/teacher"

export function DeleteDocumentButton({ id, title }: { id: string; title: string }) {
  const router = useRouter()
  const [pending, start] = useTransition()

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
          <Trash2 /> Xoá tài liệu
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Xoá “{title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            Mọi chương, bài giảng, lịch sử hỏi đáp và kết quả kiểm tra của tài liệu này sẽ bị xoá. Từ vựng đã thêm vào sổ vẫn giữ nguyên.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Huỷ</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive hover:bg-destructive/90 text-white"
            disabled={pending}
            onClick={(e) => {
              e.preventDefault()
              start(async () => {
                const res = await deleteTeacherDocument(id)
                if (!res.ok) return void toast.error(res.error)
                toast.success("Đã xoá tài liệu.")
                router.push("/teacher")
              })
            }}
          >
            {pending && <Spinner />} Xoá
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
