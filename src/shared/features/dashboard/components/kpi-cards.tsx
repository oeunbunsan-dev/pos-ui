"use client"

import { TrendingUp } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import {
  KPI_STATS,
  type StatCardItem,
} from "@/src/shared/features/dashboard/data/dashboard-data"
import type { DashboardKPISummaryCards } from "@/src/shared/apis/services/dashboard.service"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

const ACCENT_STYLES: Record<
  StatCardItem["accent"],
  {
    value: string
    iconBox: string
    badge: string
    bar: string
    dragon: string
  }
> = {
  blue: {
    value: "text-blue-600 dark:text-blue-400",
    iconBox:
      "bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400",
    badge: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
    bar: "from-blue-500 to-sky-400",
    dragon:
      "bg-blue-500/20 group-hover:bg-blue-500/30 dark:bg-blue-400/20 dark:group-hover:bg-blue-400/30",
  },
  emerald: {
    value: "text-emerald-600 dark:text-emerald-400",
    iconBox:
      "bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/20 dark:bg-emerald-500/15 dark:text-emerald-400",
    badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    bar: "from-emerald-500 to-teal-400",
    dragon:
      "bg-emerald-500/20 group-hover:bg-emerald-500/30 dark:bg-emerald-400/20 dark:group-hover:bg-emerald-400/30",
  },
  rose: {
    value: "text-rose-600 dark:text-rose-400",
    iconBox:
      "bg-rose-500/10 text-rose-600 ring-1 ring-rose-500/20 dark:bg-rose-500/15 dark:text-rose-400",
    badge: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
    bar: "from-rose-500 to-pink-400",
    dragon:
      "bg-rose-500/20 group-hover:bg-rose-500/30 dark:bg-rose-400/20 dark:group-hover:bg-rose-400/30",
  },
  amber: {
    value: "text-amber-600 dark:text-amber-400",
    iconBox:
      "bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20 dark:bg-amber-500/15 dark:text-amber-400",
    badge: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    bar: "from-amber-500 to-orange-400",
    dragon:
      "bg-amber-500/20 group-hover:bg-amber-500/30 dark:bg-amber-400/20 dark:group-hover:bg-amber-400/30",
  },
}

export function KpiCards({
  kpiCards,
}: {
  kpiCards: DashboardKPISummaryCards | null
}) {
  const { t, showDashboardCardDragon } = useAppSettings()

  const valueMap: Record<string, string> = kpiCards
    ? {
        "total-sales": String(kpiCards.totalSales),
        "total-customers": String(kpiCards.totalCustomers),
        "total-items": String(kpiCards.totalItems),
        "total-item-kits": String(kpiCards.totalItemKits),
      }
    : {}

  const trendMap: Record<string, string> = kpiCards
    ? {
        "total-sales": kpiCards.totalSalesTrend,
        "total-customers": kpiCards.totalCustomersTrend,
        "total-items": t.kpi.newItems.replace(
          "{count}",
          String(kpiCards.newItemsCount),
        ),
      }
    : {}

  const labelMap: Record<
    string,
    { label: string; sublabel: string; trend?: string }
  > = {
    "total-sales": {
      label: t.kpi.totalSales,
      sublabel: t.kpi.totalSalesSub,
    },
    "total-customers": {
      label: t.kpi.totalCustomers,
      sublabel: t.kpi.totalCustomersSub,
    },
    "total-items": {
      label: t.kpi.totalItems,
      sublabel: t.kpi.totalItemsSub,
      trend: t.kpi.newItems.replace("{count}", "0"),
    },
    "total-item-kits": {
      label: t.kpi.totalItemKits,
      sublabel: t.kpi.totalItemKitsSub,
      trend: t.kpi.active,
    },
  }

  return (
    <section
      aria-label="Key performance metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {KPI_STATS.map((stat) => {
        const Icon = stat.icon
        const style = ACCENT_STYLES[stat.accent]
        const translated = labelMap[stat.id]

        return (
          <Card
            key={stat.id}
            className="group relative overflow-hidden py-0 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
          >
            <div
              className={`h-1 w-full bg-gradient-to-r ${style.bar}`}
              aria-hidden="true"
            />
            {showDashboardCardDragon && (
              <>
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1 left-1 z-0 h-12 w-9 -scale-x-100 select-none transition-colors duration-200 ${style.dragon}`}
                  style={{
                    WebkitMaskImage: 'url("/images/card-naga-top.png")',
                    maskImage: 'url("/images/card-naga-top.png")',
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskPosition: "top right",
                    maskPosition: "top right",
                  }}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1 right-1 z-0 h-12 w-9 select-none transition-colors duration-200 ${style.dragon}`}
                  style={{
                    WebkitMaskImage: 'url("/images/card-naga-top.png")',
                    maskImage: 'url("/images/card-naga-top.png")',
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskPosition: "top right",
                    maskPosition: "top right",
                  }}
                />
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -right-0.5 -bottom-0.5 z-0 h-28 w-20 select-none transition-all duration-200 group-hover:scale-105 ${style.dragon}`}
                  style={{
                    WebkitMaskImage: 'url("/images/card-dragon.png")',
                    maskImage: 'url("/images/card-dragon.png")',
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskPosition: "bottom right",
                    maskPosition: "bottom right",
                  }}
                />
              </>
            )}
            <CardContent className="relative z-10 flex items-start justify-between gap-4 p-5">
              <div className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs font-medium tracking-wide text-muted-foreground">
                  {translated?.label ?? stat.label}
                </span>
                <span
                  className={`text-3xl font-bold tracking-tight tabular-nums ${style.value}`}
                >
                  {valueMap[stat.id] ?? stat.value}
                </span>
                <div className="mt-1 flex items-center gap-1.5">
                  <Badge
                    variant="secondary"
                    className={`h-5 gap-1 rounded-full px-2 text-[11px] font-medium ${style.badge}`}
                  >
                    <TrendingUp className="size-3" />
                    {trendMap[stat.id] ?? translated?.trend ?? stat.trend}
                  </Badge>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {translated?.sublabel ?? stat.sublabel}
                  </span>
                </div>
              </div>

              <div
                className={`flex size-12 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${style.iconBox}`}
              >
                <Icon className="size-5" />
              </div>
            </CardContent>
          </Card>
        )
      })}
    </section>
  )
}
