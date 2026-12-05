"use client"

import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  NAV_ITEMS,
  type NavSectionId,
} from "@/src/shared/features/dashboard/data/dashboard-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface ModulePlaceholderViewProps {
  sectionId: Exclude<NavSectionId, "dashboard">
}

export function ModulePlaceholderView({
  sectionId,
}: ModulePlaceholderViewProps) {
  const { t } = useAppSettings()
  const item = NAV_ITEMS.find((nav) => nav.id === sectionId) ?? NAV_ITEMS[0]
  const Icon = item.icon

  return (
    <Card className="mx-auto mt-6 w-full max-w-xl shadow-xs">
      <CardHeader className="gap-2">
        <div className="flex items-center justify-between">
          <div className="flex size-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/15">
            <Icon className="size-5" />
          </div>
          <Badge variant="secondary" className="font-mono text-xs">
            {item.href}
          </Badge>
        </div>
        <CardTitle className="text-lg">{t.nav[item.id]}</CardTitle>
        <CardDescription>{t.moduleDescriptions[item.id]}</CardDescription>
      </CardHeader>
      <CardContent className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href="/dashboard" />}
        >
          <ArrowLeft className="size-4" />
          {t.common.backToDashboard}
        </Button>
      </CardContent>
    </Card>
  )
}
