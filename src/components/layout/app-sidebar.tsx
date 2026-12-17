"use client"

import {
  BookMarked,
  Library,
  ChevronRight,
  Download,
  Flame,
  GalleryVerticalEnd,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  LogOut,
  Plus,
  Sparkles,
  Target,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { useMemo, useState } from "react"

import { Logo } from "@/components/brand"
import { FolderDialog } from "@/components/folders/folder-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar"
import { signOut } from "@/lib/actions/auth"
import { LANGS } from "@/lib/lang"
import type { FolderWithCount, Lang } from "@/lib/types"

const NAV = [
  { href: "/", label: "Tổng quan", icon: LayoutDashboard },
  { href: "/flashcards", label: "Ôn flashcard", icon: GalleryVerticalEnd },
  { href: "/quiz", label: "Quiz", icon: Target },
  { href: "/library", label: "Thư viện từ", icon: BookMarked },
  { href: "/decks", label: "Kho từ vựng", icon: Library },
  { href: "/teacher", label: "Giáo viên AI", icon: GraduationCap },
]

export function AppSidebar({
  user,
  folders,
  lang,
}: {
  user: { email: string }
  folders: FolderWithCount[]
  lang: Lang
}) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { setOpenMobile } = useSidebar()
  const [dialogOpen, setDialogOpen] = useState(false)

  const childrenOf = useMemo(() => {
    const map = new Map<string | null, FolderWithCount[]>()
    for (const f of folders) {
      const list = map.get(f.parent_id) ?? []
      list.push(f)
      map.set(f.parent_id, list)
    }
    return map
  }, [folders])

  const filter = pathname === "/library" ? searchParams.get("filter") : null
  const closeMobile = () => setOpenMobile(false)

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="gap-4 pt-3">
        <Link href="/" onClick={closeMobile} className="px-1 group-data-[collapsible=icon]:px-0">
          <Logo className="group-data-[collapsible=icon]:[&>span:last-child]:hidden" />
        </Link>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              asChild
              size="lg"
              tooltip="Thêm từ mới"
              className="bg-brand-gradient hover:bg-brand-gradient h-11 justify-center text-white shadow-md shadow-violet-500/20 hover:text-white hover:opacity-95 active:text-white"
            >
              <Link href="/add" onClick={closeMobile}>
                <Sparkles />
                <span className="font-semibold">Thêm từ mới</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Học {LANGS[lang].learner}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map(({ href, label, icon: Icon }) => (
                <SidebarMenuItem key={href}>
                  <SidebarMenuButton
                    asChild
                    tooltip={label}
                    isActive={href === "/" ? pathname === "/" : pathname.startsWith(href) && !(href === "/library" && filter)}
                  >
                    <Link href={href} onClick={closeMobile}>
                      <Icon />
                      <span>{label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Từ khó" isActive={filter === "hard"}>
                  <Link href="/library?filter=hard" onClick={closeMobile}>
                    <Flame />
                    <span>Từ khó</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Folder {LANGS[lang].learner}</SidebarGroupLabel>
          <SidebarGroupAction title="Tạo folder" onClick={() => setDialogOpen(true)}>
            <Plus /> <span className="sr-only">Tạo folder</span>
          </SidebarGroupAction>
          <SidebarGroupContent>
            <SidebarMenu>
              {(childrenOf.get(null) ?? []).map((folder) => (
                <FolderNode
                  key={folder.id}
                  folder={folder}
                  childrenOf={childrenOf}
                  pathname={pathname}
                  onNavigate={closeMobile}
                />
              ))}
              {folders.length === 0 && (
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={() => setDialogOpen(true)} className="text-muted-foreground">
                    <Plus />
                    <span>Tạo folder đầu tiên</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip="Chưa phân loại" isActive={filter === "unsorted"}>
                  <Link href="/library?filter=unsorted" onClick={closeMobile}>
                    <Inbox />
                    <span>Chưa phân loại</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton size="lg" className="data-[state=open]:bg-sidebar-accent">
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="bg-brand-gradient rounded-lg font-semibold text-white">
                      {user.email.slice(0, 1).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-medium">{user.email.split("@")[0]}</span>
                    <span className="text-muted-foreground truncate text-xs">{user.email}</span>
                  </div>
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width) min-w-56">
                <DropdownMenuLabel className="text-muted-foreground text-xs font-normal">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <a href="/api/export" download>
                    <Download /> Xuất CSV (Excel / Anki)
                  </a>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => signOut()}>
                  <LogOut /> Đăng xuất
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />

      <FolderDialog open={dialogOpen} onOpenChange={setDialogOpen} folders={folders} key={String(dialogOpen)} />
    </Sidebar>
  )
}

function FolderNode({
  folder,
  childrenOf,
  pathname,
  onNavigate,
}: {
  folder: FolderWithCount
  childrenOf: Map<string | null, FolderWithCount[]>
  pathname: string
  onNavigate: () => void
}) {
  const kids = childrenOf.get(folder.id) ?? []
  const href = `/folders/${folder.id}`
  const active = pathname === href
  const containsActive = kids.some((k) => pathname === `/folders/${k.id}`)

  if (!kids.length) {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton asChild tooltip={folder.name} isActive={active}>
          <Link href={href} onClick={onNavigate}>
            <span className="text-base leading-none">{folder.emoji}</span>
            <span>{folder.name}</span>
          </Link>
        </SidebarMenuButton>
        <SidebarMenuBadge>{folder.word_count}</SidebarMenuBadge>
      </SidebarMenuItem>
    )
  }

  return (
    <Collapsible asChild defaultOpen={active || containsActive}>
      <SidebarMenuItem>
        <SidebarMenuButton asChild tooltip={folder.name} isActive={active}>
          <Link href={href} onClick={onNavigate}>
            <span className="text-base leading-none">{folder.emoji}</span>
            <span>{folder.name}</span>
          </Link>
        </SidebarMenuButton>
        <CollapsibleTrigger asChild>
          <SidebarMenuAction className="data-[state=open]:rotate-90">
            <ChevronRight />
            <span className="sr-only">Mở folder con</span>
          </SidebarMenuAction>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <SidebarMenuSub>
            {kids.map((kid) => (
              <SidebarMenuSubItem key={kid.id}>
                <SidebarMenuSubButton asChild isActive={pathname === `/folders/${kid.id}`}>
                  <Link href={`/folders/${kid.id}`} onClick={onNavigate}>
                    <span>{kid.emoji}</span>
                    <span>{kid.name}</span>
                    <span className="text-muted-foreground ml-auto text-xs tabular-nums">{kid.word_count}</span>
                  </Link>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            ))}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  )
}
