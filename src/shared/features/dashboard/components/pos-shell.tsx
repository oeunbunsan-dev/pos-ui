"use client"

import * as React from "react"

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { PosErrorBoundary } from "@/src/shared/components/customs/error-boundary"
import { PosHeader } from "@/src/shared/features/dashboard/components/pos-header"
import { PosSidebar } from "@/src/shared/features/dashboard/components/pos-sidebar"

export function PosShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider defaultOpen>
      <PosSidebar />
      <SidebarInset className="min-h-svh bg-muted/30">
        <PosHeader />
        <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 p-4 lg:p-6">
          <PosErrorBoundary>{children}</PosErrorBoundary>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
