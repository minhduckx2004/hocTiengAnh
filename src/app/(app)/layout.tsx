import { Suspense } from "react"

import { AppHeader } from "@/components/layout/app-header"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { CommandMenu } from "@/components/layout/command-menu"
import { LangSwitch, LangSwitchFallback } from "@/components/layout/lang-switch"
import { MobileNav, MobileNavView } from "@/components/layout/mobile-nav"
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuItem,
  SidebarProvider,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { getFolders, getLang, getUser } from "@/lib/data"

async function SidebarLoader() {
  const [user, folders, lang] = await Promise.all([getUser(), getFolders(), getLang()])
  return <AppSidebar user={user} folders={folders} lang={lang} />
}

async function LangSwitchLoader() {
  return <LangSwitch lang={await getLang()} />
}

function SidebarFallback() {
  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader className="gap-4 pt-3">
        <Skeleton className="h-9 w-28 rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </SidebarHeader>
      <SidebarContent className="px-2">
        <SidebarMenu>
          {["70%", "55%", "80%", "62%", "48%", "75%", "58%", "66%"].map((width, i) => (
            <SidebarMenuItem key={i} className="flex h-8 items-center gap-2 px-2">
              <Skeleton className="size-4 rounded-md" />
              <Skeleton className="h-4" style={{ width }} />
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarContent>
    </Sidebar>
  )
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <Suspense fallback={<SidebarFallback />}>
        <SidebarLoader />
      </Suspense>
      <SidebarInset className="bg-app-glow">
        <AppHeader
          langSwitch={
            <Suspense fallback={<LangSwitchFallback />}>
              <LangSwitchLoader />
            </Suspense>
          }
        />
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 md:pt-6 md:pb-16 lg:px-10">{children}</div>
      </SidebarInset>
      <CommandMenu />
      <Suspense fallback={<MobileNavView pathname="" />}>
        <MobileNav />
      </Suspense>
    </SidebarProvider>
  )
}
