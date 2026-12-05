"use client"

import * as React from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  Check,
  ChevronDown,
  Clock,
  LogOut,
  Settings,
  User,
} from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { authService } from "@/src/shared/apis/services/auth.service"
import { NAV_ITEMS } from "@/src/shared/features/dashboard/data/dashboard-data"
import type { Locale } from "@/src/shared/i18n/translations"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

const HEADER_LANGUAGES: { code: Locale; label: string; flag: string }[] = [
  { code: "km", label: "ភាសាខ្មែរ", flag: "🇰🇭" },
  { code: "en", label: "English", flag: "🇺🇸" },
]

function formatPosDateTime(date: Date): string {
  const time = date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
  const day = String(date.getDate()).padStart(2, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const year = date.getFullYear()
  return `${time.toLowerCase()} · ${day}-${month}-${year}`
}

export function PosHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { locale, setLocale, t } = useAppSettings()
  const [formattedTime, setFormattedTime] = React.useState<string>("")

  const currentLanguage =
    HEADER_LANGUAGES.find((lang) => lang.code === locale) ?? HEADER_LANGUAGES[0]

  const pageTitle = React.useMemo(() => {
    if (pathname === "/settings" || pathname.startsWith("/settings/")) {
      return t.nav.settings
    }
    const matchedNav = NAV_ITEMS.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
    )
    return matchedNav ? t.nav[matchedNav.id] : t.nav.dashboard
  }, [pathname, t])

  React.useEffect(() => {
    const updateClock = () => setFormattedTime(formatPosDateTime(new Date()))
    updateClock()
    const interval = window.setInterval(updateClock, 30_000)
    return () => window.clearInterval(interval)
  }, [])

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-background/85 px-4 backdrop-blur-md lg:px-6">
      <div className="flex items-center gap-2.5">
        <SidebarTrigger className="-ml-1 text-muted-foreground hover:text-foreground" />
        <Separator orientation="vertical" className="mr-1 h-4" />
        <h1 className="text-base font-semibold tracking-tight text-foreground">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <div className="hidden items-center gap-1.5 rounded-lg border bg-muted/50 px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums md:flex">
          <Clock className="size-3.5 text-blue-600" />
          <span>{formattedTime || "02:20 pm · 24-03-2021"}</span>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 rounded-lg border-border/80 bg-background px-2.5 text-xs font-medium shadow-2xs"
              />
            }
          >
            <span className="text-sm leading-none" aria-hidden="true">
              {currentLanguage.flag}
            </span>
            <span className="hidden sm:inline">{currentLanguage.label}</span>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t.header.language}</DropdownMenuLabel>
              {HEADER_LANGUAGES.map((lang) => (
                <DropdownMenuItem
                  key={lang.code}
                  onClick={() => setLocale(lang.code)}
                  className="justify-between"
                >
                  <span className="flex items-center gap-2">
                    <span>{lang.flag}</span>
                    <span>{lang.label}</span>
                  </span>
                  {locale === lang.code && (
                    <Check className="size-3.5 text-blue-600" />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="sm"
                className="h-9 gap-2 rounded-lg px-2 hover:bg-muted/70"
              />
            }
          >
            <Avatar size="sm" className="ring-1 ring-blue-600/20">
              <AvatarFallback className="bg-blue-600/10 text-[11px] font-semibold text-blue-700">
                SO
              </AvatarFallback>
            </Avatar>
            <div className="hidden flex-col items-start text-left leading-tight sm:flex">
              <span className="text-xs font-semibold text-foreground">
                SMALL Operation
              </span>
              <span className="text-[10px] text-muted-foreground">
                {t.header.administrator}
              </span>
            </div>
            <ChevronDown className="hidden size-3.5 text-muted-foreground sm:inline" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuGroup>
              <DropdownMenuLabel>{t.header.account}</DropdownMenuLabel>
              <DropdownMenuItem>
                <User className="size-4" />
                <span>{t.header.profile}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push("/settings")}>
                <Settings className="size-4" />
                <span>{t.header.storeSettings}</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={async () => {
                await authService.logout()
                router.push("/login")
              }}
            >
              <LogOut className="size-4" />
              <span>{t.header.logout}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
