"use client"

import { FolderPlus, MoreHorizontal, Pencil, Trash2 } from "lucide-react"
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { deleteFolder } from "@/lib/actions/folders"
import type { Folder } from "@/lib/types"

import { FolderDialog } from "./folder-dialog"

export function FolderMenu({ folder, folders }: { folder: Folder; folders: Folder[] }) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [creatingChild, setCreatingChild] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [, startTransition] = useTransition()

  const remove = () =>
    startTransition(async () => {
      const res = await deleteFolder(folder.id)
      if (!res.ok) return void toast.error(res.error)
      toast.success(`Đã xoá folder ${folder.name}`)
      router.push("/")
    })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Tuỳ chọn folder">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setEditing(true)}>
            <Pencil /> Sửa tên, màu, biểu tượng
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setCreatingChild(true)}>
            <FolderPlus /> Tạo folder con
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setConfirming(true)}>
            <Trash2 /> Xoá folder
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {editing && <FolderDialog open={editing} onOpenChange={setEditing} folders={folders} folder={folder} />}
      {creatingChild && (
        <FolderDialog open={creatingChild} onOpenChange={setCreatingChild} folders={folders} defaultParentId={folder.id} />
      )}

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Xoá folder {folder.emoji} {folder.name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Folder con cũng bị xoá. Từ vựng bên trong <b>không mất</b> mà được chuyển sang mục “Chưa phân loại”.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Huỷ</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive hover:bg-destructive/90 text-white">
              Xoá folder
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
