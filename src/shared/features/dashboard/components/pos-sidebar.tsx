"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { LogOut, Settings, Store } from "lucide-react"

import { authService } from "@/src/shared/apis/services/auth.service"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { NAV_ITEMS } from "@/src/shared/features/dashboard/data/dashboard-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

export function PosSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { t } = useAppSettings()

  const handleLogout = async () => {
    await authService.logout()
    router.push("/login")
  }

  const isSettingsActive =
    pathname === "/settings" || pathname.startsWith("/settings/")

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border px-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<Link href="/dashboard" />}
              className="hover:bg-transparent active:bg-transparent data-active:bg-transparent"
              tooltip={t.brand.title}
            >
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-sky-600 text-white shadow-sm ring-1 ring-white/20">
                <Store className="size-4" />
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-semibold tracking-tight text-white">
                  {t.brand.title}
                </span>
                <span className="truncate text-[11px] text-sidebar-foreground/60">
                  {t.brand.subtitle}
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent className="px-2 py-3">
        <SidebarGroup className="p-0">
          <SidebarGroupLabel className="px-2 text-[11px] font-medium tracking-wider text-sidebar-foreground/45 uppercase">
            {t.nav.groupLabel}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const label = t.nav[item.id]
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`)

                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={isActive}
                      tooltip={label}
                      render={<Link href={item.href} />}
                      className={
                        isActive
                          ? "h-9 rounded-lg bg-blue-600 font-medium text-white shadow-xs hover:bg-blue-600 hover:text-white data-active:bg-blue-600 data-active:text-white"
                          : "h-9 rounded-lg text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-white"
                      }
                    >
                      <Icon className="size-4" />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator className="mx-3 bg-sidebar-border" />

      <SidebarFooter className="p-2">
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={isSettingsActive}
              tooltip={t.nav.settings}
              render={<Link href="/settings" />}
              className={
                isSettingsActive
                  ? "h-9 rounded-lg bg-blue-600 font-medium text-white shadow-xs hover:bg-blue-600 hover:text-white data-active:bg-blue-600 data-active:text-white"
                  : "h-9 rounded-lg text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-white"
              }
            >
              <Settings className="size-4" />
              <span>{t.nav.settings}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip={t.nav.logout}
              onClick={handleLogout}
              className="h-9 rounded-lg text-sidebar-foreground/70 transition-colors hover:bg-rose-500/15 hover:text-rose-300"
            >
              <LogOut className="size-4" />
              <span>{t.nav.logout}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
