"use client"

import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  ArrowLeft,
  BarChart3,
  FileSearch,
  LayoutDashboard,
  Package,
  ShoppingCart,
  Store,
  Users,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

export function NotFoundView() {
  const { t } = useAppSettings()
  const router = useRouter()
  const pathname = usePathname()

  const quickLinks = [
    { href: "/sales", label: t.nav.sales, icon: ShoppingCart },
    { href: "/items", label: t.nav.items, icon: Package },
    { href: "/customers", label: t.nav.customers, icon: Users },
    { href: "/reports", label: t.nav.reports, icon: BarChart3 },
  ] as const

  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-muted/30 px-4 py-10">
      <Image
        src="/images/sidebar-flower.png"
        alt=""
        width={552}
        height={1024}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 z-0 h-auto w-48 select-none opacity-45 sm:w-64 md:w-72 dark:opacity-25"
      />
      <Image
        src="/images/sidebar-flower.png"
        alt=""
        width={552}
        height={1024}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 z-0 h-auto w-48 -scale-x-100 select-none opacity-45 sm:w-64 md:w-72 dark:opacity-25"
      />

      <Link
        href="/dashboard"
        className="relative z-10 mb-6 flex items-center gap-3 rounded-xl px-2 py-1 transition-opacity hover:opacity-85"
      >
        <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-sky-600 text-white shadow-sm ring-1 ring-blue-500/20">
          <Store className="size-5" />
        </div>
        <div className="leading-tight">
          <p className="text-base font-semibold tracking-tight text-foreground">
            {t.brand.title}
          </p>
          <p className="text-xs text-muted-foreground">{t.brand.subtitle}</p>
        </div>
      </Link>

      <Card className="relative z-10 w-full max-w-lg overflow-hidden border shadow-sm">
        <div
          aria-hidden="true"
          className="h-1 w-full bg-gradient-to-r from-blue-500 via-sky-500 to-blue-600"
        />
        <CardContent className="flex flex-col items-center px-6 py-8 text-center sm:px-8 sm:py-10">
          <Badge
            variant="secondary"
            className="mb-4 rounded-full bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-600 dark:bg-blue-400/15 dark:text-blue-400"
          >
            {t.notFound.badge}
          </Badge>

          <div
            aria-hidden="true"
            className="mb-4 flex items-center justify-center gap-2.5 select-none"
          >
            <span className="bg-gradient-to-b from-foreground to-foreground/60 bg-clip-text text-6xl font-bold tracking-tighter text-transparent tabular-nums sm:text-7xl">
              4
            </span>
            <span className="flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500/15 to-sky-500/10 text-blue-600 ring-1 ring-blue-500/20 sm:size-16 dark:text-blue-400">
              <FileSearch className="size-7 sm:size-8" />
            </span>
            <span className="bg-gradient-to-b from-foreground to-foreground/60 bg-clip-text text-6xl font-bold tracking-tighter text-transparent tabular-nums sm:text-7xl">
              4
            </span>
          </div>

          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {t.notFound.title}
          </h1>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {t.notFound.description}
          </p>

          {pathname && (
            <div className="mt-4 flex max-w-full items-center gap-2 rounded-lg border border-border/70 bg-muted/60 px-3 py-1.5 text-xs">
              <span className="shrink-0 text-muted-foreground">
                {t.notFound.requestedPath}:
              </span>
              <code className="truncate font-mono text-foreground">
                {pathname}
              </code>
            </div>
          )}

          <div className="mt-6 flex w-full flex-col justify-center gap-2.5 sm:w-auto sm:flex-row">
            <Button
              size="lg"
              nativeButton={false}
              render={<Link href="/dashboard" />}
              className="gap-2 bg-gradient-to-r from-blue-600 to-sky-600 text-white shadow-sm hover:from-blue-600/90 hover:to-sky-600/90"
            >
              <LayoutDashboard className="size-4" />
              <span>{t.notFound.backToDashboard}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => router.back()}
              className="gap-2"
            >
              <ArrowLeft className="size-4" />
              <span>{t.notFound.goBack}</span>
            </Button>
          </div>

          <Separator className="my-6" />

          <div className="w-full space-y-2.5">
            <p className="text-xs font-medium text-muted-foreground">
              {t.notFound.quickLinksLabel}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {quickLinks.map((item) => {
                const Icon = item.icon
                return (
                  <Button
                    key={item.href}
                    variant="secondary"
                    size="sm"
                    nativeButton={false}
                    render={<Link href={item.href} />}
                    className="gap-1.5 rounded-full px-3 text-xs"
                  >
                    <Icon className="size-3.5 text-muted-foreground" />
                    <span>{item.label}</span>
                  </Button>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default NotFoundView
