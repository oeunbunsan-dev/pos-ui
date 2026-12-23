"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Loader2,
  Package,
  PackagePlus,
  Send,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { toast } from "@/components/ui/toast"
import {
  dashboardService,
  type DashboardStockAlerts,
} from "@/src/shared/apis/services/dashboard.service"
import { resolveImageUrl } from "@/src/shared/apis/services/upload.service"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { subscribeStockAlertsUpdated } from "@/src/shared/utils/stock-alerts-events"

const POLL_INTERVAL_MS = 60_000

export function StockAlertsBell() {
  const pathname = usePathname()
  const { t } = useAppSettings()
  const sa = t.stockAlerts

  const [open, setOpen] = React.useState(false)
  const [alerts, setAlerts] = React.useState<DashboardStockAlerts | null>(null)
  const [isSendingTelegram, setIsSendingTelegram] = React.useState(false)
  const isFetchingRef = React.useRef(false)

  const fetchAlerts = React.useCallback(async () => {
    if (isFetchingRef.current) {
      return
    }
    isFetchingRef.current = true
    try {
      const result = await dashboardService.getStockAlerts()
      setAlerts(result)
    } catch {
      // Ignore if offline or unauthenticated
    } finally {
      isFetchingRef.current = false
    }
  }, [])

  React.useEffect(() => {
    void fetchAlerts()
  }, [fetchAlerts, pathname])

  React.useEffect(() => {
    const triggerRefresh = () => {
      void fetchAlerts()
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void fetchAlerts()
      }
    }

    const unsubscribe = subscribeStockAlertsUpdated(triggerRefresh)
    window.addEventListener("focus", triggerRefresh)
    document.addEventListener("visibilitychange", handleVisibilityChange)

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchAlerts()
      }
    }, POLL_INTERVAL_MS)

    return () => {
      unsubscribe()
      window.removeEventListener("focus", triggerRefresh)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
      window.clearInterval(pollInterval)
    }
  }, [fetchAlerts])

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      void fetchAlerts()
    }
  }

  const handleSendTelegram = async () => {
    if (isSendingTelegram) return
    setIsSendingTelegram(true)
    try {
      await dashboardService.sendStockAlertsToTelegram()
      toast.add({
        type: "success",
        title: sa.sentToTelegram,
      })
    } catch (error) {
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : sa.sendToTelegramFailed
      toast.add({
        type: "error",
        title: message,
      })
    } finally {
      setIsSendingTelegram(false)
    }
  }

  const outOfStockCount = alerts?.outOfStockCount ?? 0
  const lowStockCount = alerts?.lowStockCount ?? 0
  const totalAlerts = outOfStockCount + lowStockCount
  const items = alerts?.items ?? []
  const hasAlerts = totalAlerts > 0
  const viewAllHref =
    outOfStockCount > 0
      ? "/items?stockStatus=out_of_stock"
      : "/items?stockStatus=low_stock"

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={sa.title}
            className="relative size-8 rounded-lg border-border/80 bg-background text-muted-foreground shadow-2xs hover:text-foreground"
          />
        }
      >
        <Bell className="size-4" />
        {hasAlerts && (
          <span
            className={`absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold text-white ring-2 ring-background tabular-nums ${
              outOfStockCount > 0 ? "bg-rose-600" : "bg-amber-500"
            }`}
          >
            {totalAlerts > 99 ? "99+" : totalAlerts}
          </span>
        )}
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[min(calc(100vw-1.5rem),26rem)] gap-0 overflow-hidden p-0 shadow-lg"
      >
        {/* Header */}
        <div className="flex flex-col gap-2.5 border-b bg-card px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <div
              className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${
                hasAlerts
                  ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                  : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {hasAlerts ? (
                <AlertTriangle className="size-4" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold tracking-tight text-foreground">
                {sa.title}
              </p>
              <p className="text-xs text-muted-foreground">{sa.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/items?stockStatus=out_of_stock"
              onClick={() => setOpen(false)}
            >
              <Badge
                variant="secondary"
                className="h-5.5 gap-1 rounded-full bg-rose-500/10 px-2.5 text-[11px] font-medium text-rose-700 tabular-nums transition-colors hover:bg-rose-500/20 dark:text-rose-300"
              >
                <span>{sa.outOfStock}:</span>
                <span className="font-semibold">{outOfStockCount}</span>
              </Badge>
            </Link>

            <Link
              href="/items?stockStatus=low_stock"
              onClick={() => setOpen(false)}
            >
              <Badge
                variant="secondary"
                className="h-5.5 gap-1 rounded-full bg-amber-500/15 px-2.5 text-[11px] font-medium text-amber-700 tabular-nums transition-colors hover:bg-amber-500/25 dark:text-amber-300"
              >
                <span>{sa.lowStock}:</span>
                <span className="font-semibold">{lowStockCount}</span>
              </Badge>
            </Link>
          </div>
        </div>

        {/* Items list */}
        <div className="max-h-80 overflow-y-auto">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-8 text-center">
              <CheckCircle2 className="size-7 text-emerald-500" />
              <p className="text-sm font-medium text-foreground">
                {sa.healthyTitle}
              </p>
              <p className="max-w-xs text-xs text-muted-foreground">
                {sa.healthyDesc}
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {items.map((item) => {
                const imgUrl = resolveImageUrl(item.imageUrl)
                const isOut = item.status === "out_of_stock"
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2.5 px-4 py-2.5 transition-colors hover:bg-muted/40"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {imgUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imgUrl}
                          alt={item.name}
                          className="size-8 shrink-0 rounded-lg border object-cover"
                        />
                      ) : (
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border bg-muted/40 text-muted-foreground">
                          <Package className="size-3.5" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-foreground">
                          {item.name}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {item.categoryFullPath}
                          {item.upc ? ` · ${item.upc}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        variant="secondary"
                        className={
                          isOut
                            ? "rounded-full bg-rose-500/10 px-2 text-[11px] font-medium text-rose-700 tabular-nums dark:text-rose-300"
                            : "rounded-full bg-amber-500/15 px-2 text-[11px] font-medium text-amber-700 tabular-nums dark:text-amber-300"
                        }
                      >
                        {isOut
                          ? sa.outOfStock
                          : `${item.quantity} ${sa.leftSuffix}`}
                      </Badge>

                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 px-2 text-[11px]"
                        nativeButton={false}
                        onClick={() => setOpen(false)}
                        render={<Link href={`/receiving?itemId=${item.id}`} />}
                      >
                        <PackagePlus className="size-3" />
                        <span>{sa.restock}</span>
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t bg-muted/20 px-4 py-2.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSendingTelegram}
            onClick={() => void handleSendTelegram()}
            className="h-7 gap-1.5 px-2.5 text-xs"
          >
            {isSendingTelegram ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Send className="size-3.5" />
            )}
            <span>
              {isSendingTelegram ? sa.sendingToTelegram : sa.sendToTelegram}
            </span>
          </Button>

          <Link
            href={viewAllHref}
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
          >
            <span>{sa.viewAll}</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}
