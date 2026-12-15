"use client"

import { FolderPlus } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import type { Folder } from "@/lib/types"

import { FolderDialog } from "./folder-dialog"

export function NewFolderButton({
  folders,
  parentId = null,
  label = "Tạo folder",
  variant = "outline",
}: {
  folders: Folder[]
  parentId?: string | null
  label?: string
  variant?: "outline" | "ghost" | "default" | "secondary"
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}>
        <FolderPlus /> {label}
      </Button>
      <FolderDialog
        key={String(open)}
        open={open}
        onOpenChange={setOpen}
        folders={folders}
        defaultParentId={parentId}
      />
    </>
  )
}
