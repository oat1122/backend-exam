import { Suspense } from "react"
import { Outlet } from "react-router-dom"

import { Separator } from "@/components/ui/separator"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"

import { AppSidebar } from "./AppSidebar"
import { Breadcrumbs } from "./Breadcrumbs"
import { PageSkeleton } from "./PageSkeleton"
import { ThemeToggle } from "./ThemeToggle"

export function AppShell() {
  return (
    <SidebarProvider>
      <AppSidebar />
      {/*
        `min-w-0` on BOTH SidebarInset and <main> is required:
        - SidebarInset is a flex ROW item (next to the sidebar). With wide
          content inside, its `min-width: auto = min-content` would push the
          flex row wider than the viewport → body horizontal scroll.
        - <main> is a flex COLUMN item inside SidebarInset; the same rule
          applies along the cross axis. Without min-w-0, wide descendants
          (Board's horizontally-scrolling column row) leak past
          `overflow-x-auto` and create a duplicate page-level scrollbar.
      */}
      <SidebarInset className="min-w-0">
        <header className="bg-background sticky top-0 z-10 flex h-14 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-4" />
          <Breadcrumbs />
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </header>
        <main className="min-w-0 flex-1">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
