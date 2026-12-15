"use client"

import { FolderInput, MoreHorizontal, Pencil, Trash2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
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
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { deleteWords, moveWords } from "@/lib/actions/words"
import type { Folder, Word } from "@/lib/types"

import { WordEditDialog } from "./word-edit-dialog"

export function WordActions({
  word,
  folders,
  onDeleted,
  redirectAfterDelete,
  variant = "icon",
}: {
  word: Word
  folders: Folder[]
  onDeleted?: () => void
  /** Trang riêng của từ: xoá xong thì chuyển về đây thay vì ở lại trang 404. */
  redirectAfterDelete?: string
  variant?: "icon" | "buttons"
}) {
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [, startTransition] = useTransition()
  const router = useRouter()

  const move = (folderId: string | null) =>
    startTransition(async () => {
      const res = await moveWords([word.id], folderId)
      if (res.ok) toast.success("Đã chuyển folder")
      else toast.error(res.error)
    })

  const remove = () =>
    startTransition(async () => {
      const res = await deleteWords([word.id])
      if (res.ok) {
        toast.success(`Đã xoá “${word.term}”`)
        onDeleted?.()
        if (redirectAfterDelete) router.replace(redirectAfterDelete)
      } else toast.error(res.error)
    })

  return (
    <>
      {variant === "buttons" && (
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          <Pencil /> Sửa
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size={variant === "icon" ? "icon-sm" : "sm"} aria-label="Tuỳ chọn" onClick={(e) => e.stopPropagation()}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem onClick={() => setEditing(true)}>
            <Pencil /> Sửa từ
          </DropdownMenuItem>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <FolderInput /> Chuyển folder
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="max-h-72 overflow-y-auto">
              <DropdownMenuItem onClick={() => move(null)}>📥 Chưa phân loại</DropdownMenuItem>
              {folders.map((f) => (
                <DropdownMenuItem key={f.id} disabled={f.id === word.folder_id} onClick={() => move(f.id)}>
                  {f.emoji} {f.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setConfirming(true)}>
            <Trash2 /> Xoá
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {editing && <WordEditDialog word={word} folders={folders} open={editing} onOpenChange={setEditing} />}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xoá “{word.term}”?</AlertDialogTitle>
            <AlertDialogDescription>Lịch sử ôn tập của từ này cũng bị xoá. Không hoàn tác được.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Huỷ</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive hover:bg-destructive/90 text-white">
              Xoá
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
