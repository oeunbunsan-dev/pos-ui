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
  type SellerMenuItemConfig,
} from "@/src/shared/apis/services/role.service"
import { resolveImageUrl } from "@/src/shared/apis/services/upload.service"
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
import {
  getSellerDefaultHref,
  SELLER_MENU_STORAGE_KEY,
  SELLER_MENU_UPDATED_EVENT,
} from "@/src/shared/features/roles/views/seller-menu-config-view"
import { PROFILE_UPDATED_EVENT } from "@/src/shared/features/profile/views/profile-view"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import tokenStorage, { isAdminToken } from "@/src/shared/utils/token"

const SIDEBAR_BRAND_STORAGE_KEY = "ekran_pos_sidebar_brand_v1"

interface SidebarBrandState {
  brandName: string | null
  brandSubtitle: string | null
  brandLogoUrl: string | null
}

export function PosSidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { t, showSidebarFlower, sidebarFlowerOpacity } = useAppSettings()
  const [canViewAdmin, setCanViewAdmin] = React.useState(false)
  const [brand, setBrand] = React.useState<SidebarBrandState>(() => {
    if (typeof window === "undefined") {
      return { brandName: null, brandSubtitle: null, brandLogoUrl: null }
    }
    try {
      const raw = window.localStorage.getItem(SIDEBAR_BRAND_STORAGE_KEY)
      if (!raw) {
        return { brandName: null, brandSubtitle: null, brandLogoUrl: null }
      }
      const parsed = JSON.parse(raw) as Partial<SidebarBrandState>
      return {
        brandName: parsed.brandName ?? null,
        brandSubtitle: parsed.brandSubtitle ?? null,
        brandLogoUrl: parsed.brandLogoUrl ?? null,
      }
    } catch {
      return { brandName: null, brandSubtitle: null, brandLogoUrl: null }
    }
  })
  const [rolePermissions, setRolePermissions] = React.useState<Record<
    PermissionModule,
    ModuleCrudPermissions
  > | null>(null)
  const [sellerMenu, setSellerMenu] = React.useState<
    SellerMenuItemConfig[] | null
  >(() => {
    if (typeof window === "undefined") return null
    try {
      const raw = window.localStorage.getItem(SELLER_MENU_STORAGE_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw) as SellerMenuItemConfig[]
      return Array.isArray(parsed) ? parsed : null
    } catch {
      return null
    }
  })

  React.useEffect(() => {
    let active = true
    const syncAccess = () => {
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

          roleService
            .getSellerMenu()
            .then((res) => {
              if (active && Array.isArray(res.items)) {
                setSellerMenu(res.items)
                try {
                  window.localStorage.setItem(
                    SELLER_MENU_STORAGE_KEY,
                    JSON.stringify(res.items),
                  )
                } catch {
                  // Ignore storage quota errors
                }
              }
            })
            .catch(() => {
              // Keep cached seller menu if API is unreachable
            })

          authService
            .getMe()
            .then((me) => {
              if (!active) return
              const nextBrand: SidebarBrandState = {
                brandName: me.brandName ?? null,
                brandSubtitle: me.brandSubtitle ?? null,
                brandLogoUrl: me.brandLogoUrl ?? null,
              }
              setBrand(nextBrand)
              try {
                window.localStorage.setItem(
                  SIDEBAR_BRAND_STORAGE_KEY,
                  JSON.stringify(nextBrand),
                )
              } catch {
                // Ignore storage quota errors
              }
            })
            .catch(() => {
              // Keep cached brand if API is unreachable
            })
        }
      })
    }

    syncAccess()
    window.addEventListener(SELLER_MENU_UPDATED_EVENT, syncAccess)
    window.addEventListener(PROFILE_UPDATED_EVENT, syncAccess)
    return () => {
      active = false
      window.removeEventListener(SELLER_MENU_UPDATED_EVENT, syncAccess)
      window.removeEventListener(PROFILE_UPDATED_EVENT, syncAccess)
    }
  }, [pathname])

  const visibleNavItems = React.useMemo(() => {
    if (canViewAdmin) {
      return NAV_ITEMS
    }

    // If Developer has configured Seller menu assignment & order, apply it
    if (sellerMenu && sellerMenu.length > 0) {
      const configById = new Map<string, SellerMenuItemConfig>(
        sellerMenu.map((entry) => [entry.id, entry]),
      )
      const assigned = NAV_ITEMS.filter((item) => {
        if (
          item.id === "roles" ||
          item.id === "menuConfig" ||
          item.id === "backup" ||
          item.id === "dbSchema"
        ) {
          return false
        }
        const entry = configById.get(item.id)
        return entry ? entry.visible : false
      })
      return assigned.sort((a, b) => {
        const orderA = configById.get(a.id)?.order ?? Number.MAX_SAFE_INTEGER
        const orderB = configById.get(b.id)?.order ?? Number.MAX_SAFE_INTEGER
        return orderA - orderB
      })
    }

    return NAV_ITEMS.filter((item) => {
      if (item.adminOnly && item.permissionModule !== "audit_logs") {
        return false
      }
      if (rolePermissions && item.permissionModule) {
        return Boolean(rolePermissions[item.permissionModule]?.canView)
      }
      return !item.adminOnly
    })
  }, [canViewAdmin, rolePermissions, sellerMenu])

  const homeHref = React.useMemo(
    () => (canViewAdmin ? "/dashboard" : getSellerDefaultHref(sellerMenu)),
    [canViewAdmin, sellerMenu],
  )

  const handleLogout = async () => {
    try {
      window.localStorage.removeItem(SIDEBAR_BRAND_STORAGE_KEY)
    } catch {
      // Ignore storage errors
    }
    await authService.logout()
    router.push("/login")
  }

  const brandTitle = brand.brandName?.trim() || t.brand.title
  const brandSubtitle = brand.brandSubtitle?.trim() || t.brand.subtitle
  const brandLogoSrc = resolveImageUrl(brand.brandLogoUrl)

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
              render={<Link href={homeHref} />}
              className="hover:bg-transparent active:bg-transparent data-active:bg-transparent"
              tooltip={brandTitle}
            >
              <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-sidebar-primary text-white shadow-sm ring-1 ring-white/20">
                {brandLogoSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={brandLogoSrc}
                    alt={brandTitle}
                    className="size-full object-cover"
                  />
                ) : (
                  <Store className="size-4" />
                )}
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
                  {brandTitle}
                </span>
                <span className="truncate text-[11px] text-sidebar-foreground/60">
                  {brandSubtitle}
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
