"use client"

import { Check } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { createFolder, updateFolder } from "@/lib/actions/folders"
import { FOLDER_COLORS, type Folder, type FolderColor } from "@/lib/types"
import { FOLDER_EMOJIS, FOLDER_STYLES } from "@/lib/ui"
import { cn } from "@/lib/utils"

const ROOT = "__root__"

export function FolderDialog({
  open,
  onOpenChange,
  folders,
  folder,
  defaultParentId = null,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  folders: Folder[]
  folder?: Folder | null
  defaultParentId?: string | null
  onCreated?: (id: string) => void
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [name, setName] = useState(folder?.name ?? "")
  const [emoji, setEmoji] = useState(folder?.emoji ?? "📚")
  const [color, setColor] = useState<FolderColor>(folder?.color ?? "violet")
  const [parentId, setParentId] = useState<string | null>(folder?.parent_id ?? defaultParentId)

  // Không cho chọn chính nó hoặc con cháu của nó làm folder cha
  const blocked = new Set<string>()
  if (folder) {
    blocked.add(folder.id)
    let grew = true
    while (grew) {
      grew = false
      for (const f of folders) {
        if (f.parent_id && blocked.has(f.parent_id) && !blocked.has(f.id)) {
          blocked.add(f.id)
          grew = true
        }
      }
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const input = { name, emoji, color, parent_id: parentId }
      const res = folder ? await updateFolder(folder.id, input) : await createFolder(input)
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(folder ? "Đã lưu folder" : `Đã tạo folder ${emoji} ${name}`)
      onOpenChange(false)
      if (!folder && res.data && "id" in res.data) {
        if (onCreated) onCreated(res.data.id)
        else router.push(`/folders/${res.data.id}`)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="space-y-5">
          <DialogHeader>
            <DialogTitle>{folder ? "Sửa folder" : "Folder mới"}</DialogTitle>
            <DialogDescription>Phân loại từ vựng theo chủ đề, ví dụ “IELTS › Environment”.</DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-3">
            <span
              className={cn(
                "flex size-14 shrink-0 items-center justify-center rounded-2xl text-3xl ring-1 ring-inset",
                FOLDER_STYLES[color].tile
              )}
            >
              {emoji}
            </span>
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="folder-name">Tên folder</Label>
              <Input
                id="folder-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Environment"
                maxLength={60}
                autoFocus
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Biểu tượng</Label>
            <div className="grid grid-cols-10 gap-1">
              {FOLDER_EMOJIS.map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  className={cn(
                    "hover:bg-muted flex aspect-square items-center justify-center rounded-lg text-lg transition",
                    emoji === e && "bg-primary/12 ring-primary/40 ring-2"
                  )}
                  aria-label={`Chọn ${e}`}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Màu</Label>
            <div className="flex flex-wrap gap-2">
              {FOLDER_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full text-white transition hover:scale-110",
                    FOLDER_STYLES[c].dot,
                    color === c && "ring-foreground/30 ring-offset-background ring-2 ring-offset-2"
                  )}
                  aria-label={FOLDER_STYLES[c].label}
                >
                  {color === c && <Check className="size-4" />}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Nằm trong</Label>
            <Select value={parentId ?? ROOT} onValueChange={(v) => setParentId(v === ROOT ? null : v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ROOT}>— Thư mục gốc —</SelectItem>
                {folders
                  .filter((f) => !blocked.has(f.id))
                  .map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.emoji} {f.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Huỷ
            </Button>
            <Button type="submit" disabled={pending || !name.trim()}>
              {pending && <Spinner />}
              {folder ? "Lưu" : "Tạo folder"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
