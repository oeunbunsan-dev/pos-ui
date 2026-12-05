"use client"

import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

import { Card } from "@/components/ui/card"
import {
  QUICK_ACTIONS,
  type QuickActionItem,
} from "@/src/shared/features/dashboard/data/dashboard-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

const ACTION_ACCENTS: Record<QuickActionItem["accent"], string> = {
  blue: "bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/15 group-hover:bg-blue-600 group-hover:text-white",
  emerald:
    "bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/15 group-hover:bg-emerald-600 group-hover:text-white",
  violet:
    "bg-violet-500/10 text-violet-600 ring-1 ring-violet-500/15 group-hover:bg-violet-600 group-hover:text-white",
  amber:
    "bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/15 group-hover:bg-amber-600 group-hover:text-white",
}

export function QuickActions() {
  const { t } = useAppSettings()

  const textMap: Record<string, { title: string; description: string }> = {
    "new-sale": {
      title: t.quickActions.newSaleTitle,
      description: t.quickActions.newSaleDesc,
    },
    "new-receiving": {
      title: t.quickActions.newReceivingTitle,
      description: t.quickActions.newReceivingDesc,
    },
    "detailed-sales-report": {
      title: t.quickActions.detailedSalesTitle,
      description: t.quickActions.detailedSalesDesc,
    },
    "summary-items-report": {
      title: t.quickActions.summaryItemsTitle,
      description: t.quickActions.summaryItemsDesc,
    },
  }

  return (
    <section
      aria-label="Quick actions"
      className="grid grid-cols-1 gap-3 md:grid-cols-2"
    >
      {QUICK_ACTIONS.map((action) => {
        const Icon = action.icon
        const translated = textMap[action.id]
        return (
          <Link
            key={action.id}
            href={action.href}
            className="group block w-full text-left focus-visible:outline-none"
          >
            <Card className="flex flex-row items-center gap-4 p-4 shadow-2xs transition-all duration-200 group-hover:border-foreground/15 group-hover:bg-card group-hover:shadow-sm group-focus-visible:ring-2 group-focus-visible:ring-ring">
              <div
                className={`flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 ${ACTION_ACCENTS[action.accent]}`}
              >
                <Icon className="size-4.5" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-blue-600">
                  {translated?.title ?? action.title}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {translated?.description ?? action.description}
                </p>
              </div>

              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground/60 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:bg-muted group-hover:text-foreground">
                <ArrowUpRight className="size-4" />
              </div>
            </Card>
          </Link>
        )
      })}
    </section>
  )
}
