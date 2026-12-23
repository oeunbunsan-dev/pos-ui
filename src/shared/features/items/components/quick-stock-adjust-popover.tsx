"use client"

import * as React from "react"
import { ArrowRight, Equal, Loader2, Minus, Plus } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { PosItem } from "@/src/shared/features/items/data/item-data"
import { formatStockBreakdown } from "@/src/shared/features/items/utils/stock-breakdown"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

type AdjustMode = "add" | "remove" | "set"

type AdjustReasonKey =
  | "stock_take"
  | "damaged"
  | "expired"
  | "gift"
  | "return"
  | "other"

interface QuickStockAdjustPopoverProps {
  item: PosItem
  children: React.ReactNode
  onAdjust: (
    item: PosItem,
    nextQuantity: number,
    reasonLabel: string
  ) => Promise<void>
}

export function QuickStockAdjustPopover({
  item,
  children,
  onAdjust,
}: QuickStockAdjustPopoverProps) {
  const { t } = useAppSettings()
  const [open, setOpen] = React.useState(false)
  const [mode, setMode] = React.useState<AdjustMode>("add")
  const [selectedUnitKey, setSelectedUnitKey] = React.useState("base")
  const [amount, setAmount] = React.useState("1")
  const [reason, setReason] = React.useState<AdjustReasonKey>("stock_take")
  const [isSaving, setIsSaving] = React.useState(false)

  const baseUnitName =
    item.baseUnit?.trim() ||
    item.units?.find((u) => u.isBaseUnit)?.unitName?.trim() ||
    "pcs"

  const extraUnits = React.useMemo(
    () =>
      (item.units ?? []).filter(
        (u) => !u.isBaseUnit && u.conversionFactor > 1 && u.unitName.trim()
      ),
    [item.units]
  )

  const unitOptions = React.useMemo(
    () => [
      {
        key: "base",
        unitName: baseUnitName,
        conversionFactor: 1,
      },
      ...extraUnits.map((u, idx) => ({
        key: u.id ?? `unit-${idx}-${u.unitName}`,
        unitName: u.unitName.trim(),
        conversionFactor: u.conversionFactor,
      })),
    ],
    [baseUnitName, extraUnits]
  )

  const selectedUnit =
    unitOptions.find((u) => u.key === selectedUnitKey) ?? unitOptions[0]

  const currentQty = item.quantity ?? 0
  const parsedAmount = Math.max(0, Number.parseInt(amount, 10) || 0)
  const deltaBase = parsedAmount * selectedUnit.conversionFactor

  const nextQty = React.useMemo(() => {
    if (mode === "add") return currentQty + deltaBase
    if (mode === "remove") return Math.max(0, currentQty - deltaBase)
    return deltaBase
  }, [currentQty, deltaBase, mode])

  const currentBreakdown = React.useMemo(
    () => formatStockBreakdown(currentQty, item.units, baseUnitName),
    [baseUnitName, currentQty, item.units]
  )

  const nextBreakdown = React.useMemo(
    () => formatStockBreakdown(nextQty, item.units, baseUnitName),
    [baseUnitName, item.units, nextQty]
  )

  const reasonLabels: Record<AdjustReasonKey, string> = {
    stock_take: t.items.reasonStockTake,
    damaged: t.items.reasonDamaged,
    expired: t.items.reasonExpired,
    gift: t.items.reasonGift,
    return: t.items.reasonReturn,
    other: t.items.reasonOther,
  }

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      setMode("add")
      setSelectedUnitKey("base")
      setAmount("1")
      setReason("stock_take")
    }
  }

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSaving) return
    setIsSaving(true)
    try {
      await onAdjust(item, nextQty, reasonLabels[reason])
      setOpen(false)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        render={
          <button
            type="button"
            title={t.items.clickToAdjustStock}
            className="group/stock inline-flex cursor-pointer flex-col items-start rounded-md text-left transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
          >
            {children}
          </button>
        }
      />

      <PopoverContent align="start" className="w-80 p-3.5">
        <form onSubmit={handleApply} className="space-y-3">
          <PopoverHeader className="space-y-1 border-b pb-2">
            <PopoverTitle className="line-clamp-1 text-sm font-semibold">
              {t.items.quickAdjustTitle}
            </PopoverTitle>
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="truncate font-medium text-foreground">
                {item.name}
              </span>
              <span className="shrink-0 tabular-nums">
                {item.quantity === null
                  ? t.items.stockUntracked
                  : currentBreakdown.formatted}
              </span>
            </div>
          </PopoverHeader>

          {/* Mode Toggle */}
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
            {(
              [
                { id: "add", label: t.items.adjustAdd, icon: Plus },
                { id: "remove", label: t.items.adjustRemove, icon: Minus },
                { id: "set", label: t.items.adjustSet, icon: Equal },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`inline-flex items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors ${
                  mode === id
                    ? id === "remove"
                      ? "bg-rose-600 text-white shadow-2xs"
                      : "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="size-3" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* Unit + Quantity */}
          <div
            className={`grid gap-2 ${
              unitOptions.length > 1 ? "grid-cols-2" : "grid-cols-1"
            }`}
          >
            {unitOptions.length > 1 && (
              <div className="grid gap-1">
                <Label className="text-[11px] text-muted-foreground">
                  {t.items.unitName}
                </Label>
                <Select
                  value={selectedUnit.key}
                  onValueChange={(val) => {
                    if (val) setSelectedUnitKey(val)
                  }}
                >
                  <SelectTrigger className="h-8 w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {unitOptions.map((u) => (
                      <SelectItem key={u.key} value={u.key}>
                        {u.unitName} (×{u.conversionFactor})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid gap-1">
              <Label className="text-[11px] text-muted-foreground">
                {t.items.quantity} ({selectedUnit.unitName})
              </Label>
              <Input
                type="number"
                min={0}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-8 text-xs tabular-nums"
                autoFocus
              />
            </div>
          </div>

          {/* Quick increment chips */}
          {mode !== "set" && (
            <div className="flex items-center gap-1.5">
              {[1, 2, 5, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setAmount(String(n))}
                  className={`flex-1 rounded-md border py-1 text-[11px] font-medium tabular-nums transition-colors ${
                    amount === String(n)
                      ? "border-blue-500/60 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                      : "bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {mode === "add" ? "+" : "-"}
                  {n}
                </button>
              ))}
            </div>
          )}

          {/* Reason */}
          <div className="grid gap-1">
            <Label className="text-[11px] text-muted-foreground">
              {t.items.adjustReason}
            </Label>
            <Select
              value={reason}
              onValueChange={(val) => {
                if (val) setReason(val as AdjustReasonKey)
              }}
            >
              <SelectTrigger className="h-8 w-full text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(reasonLabels) as AdjustReasonKey[]).map((key) => (
                  <SelectItem key={key} value={key}>
                    {reasonLabels[key]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Result preview */}
          <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-2.5 py-2 text-xs">
            <span className="text-muted-foreground">
              {t.items.newStockPreview}
            </span>
            <div className="flex items-center gap-1.5 tabular-nums">
              <span className="text-muted-foreground">
                {item.quantity === null ? "—" : currentQty}
              </span>
              <ArrowRight className="size-3 text-muted-foreground" />
              <Badge
                variant="secondary"
                className="rounded-md bg-blue-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300"
              >
                {nextBreakdown.formatted}
              </Badge>
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5 pt-0.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isSaving}
              onClick={() => setOpen(false)}
              className="h-8 text-xs"
            >
              {t.items.cancel}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isSaving}
              className="h-8 gap-1.5 bg-blue-600 text-xs text-white hover:bg-blue-700"
            >
              {isSaving && <Loader2 className="size-3 animate-spin" />}
              <span>{t.items.applyAdjust}</span>
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
