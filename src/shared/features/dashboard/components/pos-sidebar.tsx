"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { LogOut, Settings, Store } from "lucide-react"

import { authService } from "@/src/shared/apis/services/auth.service"
import {
  type ModuleCrudPermissions,
  type PermissionModule,
  roleService,
} from "@/src/shared/apis/services/role.service"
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
import tokenStorage, { isAdminToken } from "@/src/shared/utils/token"

export function PosSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { t, showSidebarFlower, sidebarFlowerOpacity } = useAppSettings()
  const [canViewAdmin, setCanViewAdmin] = React.useState(false)
  const [rolePermissions, setRolePermissions] = React.useState<Record<
    PermissionModule,
    ModuleCrudPermissions
  > | null>(null)

  React.useEffect(() => {
    let active = true
    tokenStorage.getAccessToken().then((token) => {
      if (!active) {
        return
      }
      const admin = isAdminToken(token)
      setCanViewAdmin(admin)

      if (token) {
        roleService
          .getMyPermissions()
          .then((res) => {
            if (active) {
              setCanViewAdmin(res.isSystemAdmin)
              setRolePermissions(res.permissions)
            }
          })
          .catch(() => {
            // Fall back to token-based visibility if API is unreachable
          })
      }
    })
    return () => {
      active = false
    }
  }, [pathname])

  const visibleNavItems = React.useMemo(
    () =>
      NAV_ITEMS.filter((item) => {
        if (canViewAdmin) {
          return true
        }
        if (item.adminOnly && item.permissionModule !== "audit_logs") {
          return false
        }
        if (rolePermissions && item.permissionModule) {
          return Boolean(rolePermissions[item.permissionModule]?.canView)
        }
        return !item.adminOnly
      }),
    [canViewAdmin, rolePermissions],
  )

  const handleLogout = async () => {
    await authService.logout()
    router.push("/login")
  }

  const isSettingsActive =
    pathname === "/settings" || pathname.startsWith("/settings/")

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-sidebar-border [&_[data-slot=sidebar-inner]]:relative [&_[data-slot=sidebar-inner]]:overflow-hidden"
    >
      {showSidebarFlower && (
        <img
          src="/images/sidebar-flower.png"
          alt=""
          aria-hidden="true"
          style={{ opacity: sidebarFlowerOpacity / 100 }}
          className="pointer-events-none absolute bottom-0 left-0 z-0 w-44 select-none transition-opacity duration-200 group-data-[collapsible=icon]:!opacity-0"
        />
      )}
      <SidebarHeader className="relative z-10 h-14 justify-center border-b border-sidebar-border px-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              render={<Link href="/dashboard" />}
              className="hover:bg-transparent active:bg-transparent data-active:bg-transparent"
              tooltip={t.brand.title}
            >
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-white shadow-sm ring-1 ring-white/20">
                <Store className="size-4" />
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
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

      <SidebarContent className="relative z-10 px-2 py-3">
        <SidebarGroup className="p-0">
          <SidebarGroupLabel className="px-2 text-[11px] font-medium tracking-wider text-sidebar-foreground/45 uppercase">
            {t.nav.groupLabel}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {visibleNavItems.map((item) => {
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
                          ? "h-9 rounded-lg bg-sidebar-primary font-medium text-white shadow-xs hover:bg-sidebar-primary hover:text-white data-active:bg-sidebar-primary data-active:text-white"
                          : "h-9 rounded-lg text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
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

      <SidebarSeparator className="relative z-10 mx-3 bg-sidebar-border" />

      <SidebarFooter className="relative z-10 p-2">
        <SidebarMenu className="gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={isSettingsActive}
              tooltip={t.nav.settings}
              render={<Link href="/settings" />}
              className={
                isSettingsActive
                  ? "h-9 rounded-lg bg-sidebar-primary font-medium text-white shadow-xs hover:bg-sidebar-primary hover:text-white data-active:bg-sidebar-primary data-active:text-white"
                  : "h-9 rounded-lg text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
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
