"use client"

import * as React from "react"
import { Minus, Package, Plus, Printer, Tag } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "@/components/ui/toast"
import {
  encodeCode128B,
  printBarcodeStickers,
  type BarcodeLabelPreset,
} from "@/src/shared/features/items/components/barcode-sticker"
import type { PosItem } from "@/src/shared/features/items/data/item-data"
import { KHR_RATE } from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface BarcodePrintDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  items: PosItem[]
}

export function BarcodePrintDialog({
  open,
  onOpenChange,
  items,
}: BarcodePrintDialogProps) {
  const { t } = useAppSettings()
  const storeName = t.brand.title
  const khrRate = KHR_RATE

  const printableItems = React.useMemo(
    () => items.filter((item) => item.upc.trim().length > 0),
    [items]
  )

  const [preset, setPreset] =
    React.useState<BarcodeLabelPreset>("thermal-40x30")
  const [showStoreName, setShowStoreName] = React.useState(true)
  const [showUsdPrice, setShowUsdPrice] = React.useState(true)
  const [showKhrPrice, setShowKhrPrice] = React.useState(true)
  const [copiesMap, setCopiesMap] = React.useState<Record<string, number>>(() =>
    Object.fromEntries(printableItems.map((item) => [item.id, 1]))
  )

  const totalLabels = React.useMemo(
    () =>
      printableItems.reduce(
        (sum, item) => sum + Math.max(1, copiesMap[item.id] ?? 1),
        0
      ),
    [printableItems, copiesMap]
  )

  const presetLabels: Record<BarcodeLabelPreset, string> = {
    "thermal-40x30": t.items.presetThermal40x30,
    "thermal-50x30": t.items.presetThermal50x30,
    "thermal-35x22": t.items.presetThermal35x22,
    "a4-grid": t.items.presetA4Sheet,
  }

  const updateCopies = (itemId: string, nextValue: number) => {
    const clamped = Math.max(1, Math.min(500, Math.floor(nextValue || 1)))
    setCopiesMap((prev) => ({ ...prev, [itemId]: clamped }))
  }

  const handleMatchStock = () => {
    setCopiesMap(
      Object.fromEntries(
        printableItems.map((item) => [
          item.id,
          Math.max(1, Math.min(500, item.quantity ?? 1)),
        ])
      )
    )
  }

  const previewItem = printableItems[0]
  const previewEncoded = React.useMemo(
    () => (previewItem ? encodeCode128B(previewItem.upc) : null),
    [previewItem]
  )

  const handlePrint = () => {
    const printed = printBarcodeStickers(
      printableItems.map((item) => ({
        code: item.upc,
        itemName: item.name,
        price: item.sellingPrice,
        copies: copiesMap[item.id] ?? 1,
      })),
      {
        preset,
        storeName,
        showStoreName,
        showUsdPrice,
        showKhrPrice,
        khrRate,
      }
    )

    if (!printed) {
      toast.add({
        type: "warning",
        title: t.items.noUpcToPrint,
      })
      return
    }
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="size-4.5 text-blue-600" />
            <span>{t.items.printLabelsTitle}</span>
          </DialogTitle>
          <DialogDescription>{t.items.printLabelsDesc}</DialogDescription>
        </DialogHeader>

        {printableItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 rounded-xl border bg-muted/25 py-10 text-center">
            <Package className="size-6 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {t.items.noUpcToPrint}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Label Preset + Options */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label>{t.items.labelSizeLabel}</Label>
                <Select
                  value={preset}
                  onValueChange={(value) => {
                    if (value) setPreset(value as BarcodeLabelPreset)
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue>{presetLabels[preset]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="thermal-40x30">
                      {t.items.presetThermal40x30}
                    </SelectItem>
                    <SelectItem value="thermal-50x30">
                      {t.items.presetThermal50x30}
                    </SelectItem>
                    <SelectItem value="thermal-35x22">
                      {t.items.presetThermal35x22}
                    </SelectItem>
                    <SelectItem value="a4-grid">
                      {t.items.presetA4Sheet}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col justify-end gap-2">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border bg-muted/25 px-3 py-2">
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                    <Checkbox
                      checked={showStoreName}
                      onCheckedChange={(checked) =>
                        setShowStoreName(Boolean(checked))
                      }
                    />
                    <span>{t.items.showStoreName}</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                    <Checkbox
                      checked={showUsdPrice}
                      onCheckedChange={(checked) =>
                        setShowUsdPrice(Boolean(checked))
                      }
                    />
                    <span>USD</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 text-xs">
                    <Checkbox
                      checked={showKhrPrice}
                      onCheckedChange={(checked) =>
                        setShowKhrPrice(Boolean(checked))
                      }
                    />
                    <span>KHR</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Live Sticker Preview */}
            {previewItem && previewEncoded && (
              <div className="flex flex-col items-center gap-1.5 rounded-xl border bg-muted/25 p-3.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {t.items.labelPreview}
                </span>
                <div className="flex w-52 flex-col items-center rounded-md border border-dashed border-muted-foreground/40 bg-white px-3 py-2 text-center text-slate-900 shadow-2xs">
                  {showStoreName && storeName && (
                    <span className="max-w-full truncate text-[9px] font-semibold tracking-wider text-slate-600 uppercase">
                      {storeName}
                    </span>
                  )}
                  <span className="max-w-full truncate text-xs font-bold">
                    {previewItem.name}
                  </span>
                  {(showUsdPrice || showKhrPrice) && (
                    <span className="my-0.5 text-xs font-bold tabular-nums">
                      {showUsdPrice
                        ? `$${previewItem.sellingPrice.toFixed(2)}`
                        : ""}
                      {showUsdPrice && showKhrPrice ? " " : ""}
                      {showKhrPrice ? (
                        <span className="text-[10px] font-medium text-slate-600">
                          {showUsdPrice ? "(" : ""}
                          {(
                            Math.round(
                              (previewItem.sellingPrice * khrRate) / 100
                            ) * 100
                          ).toLocaleString()}{" "}
                          ៛{showUsdPrice ? ")" : ""}
                        </span>
                      ) : null}
                    </span>
                  )}
                  <svg
                    viewBox={`0 0 ${previewEncoded.totalWidth} 44`}
                    className="h-9 w-full"
                    role="img"
                    aria-label={`Preview barcode ${previewItem.upc}`}
                  >
                    <rect
                      x="0"
                      y="0"
                      width={previewEncoded.totalWidth}
                      height="44"
                      fill="#ffffff"
                    />
                    {previewEncoded.bars.map((bar, index) => (
                      <rect
                        key={index}
                        x={bar.x}
                        y="3"
                        width={bar.width}
                        height="38"
                        fill="#000000"
                      />
                    ))}
                  </svg>
                  <span className="mt-0.5 font-mono text-[10px] tracking-widest text-slate-700">
                    {previewItem.upc}
                  </span>
                </div>
              </div>
            )}

            {/* Copies per Item */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {t.items.copiesPerItem}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleMatchStock}
                  className="h-7 px-2 text-xs text-blue-600 hover:text-blue-700"
                >
                  {t.items.matchStockQty}
                </Button>
              </div>

              <div className="max-h-44 divide-y overflow-auto rounded-lg border">
                {printableItems.map((item) => {
                  const copies = copiesMap[item.id] ?? 1
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-3 py-2"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-foreground">
                          {item.name}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {item.upc}
                          {item.quantity !== null
                            ? ` · ${item.quantity} ${t.items.inStockShort}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => updateCopies(item.id, copies - 1)}
                          aria-label={`Decrease copies for ${item.name}`}
                        >
                          <Minus className="size-3" />
                        </Button>
                        <Input
                          type="number"
                          min={1}
                          max={500}
                          value={copies}
                          onChange={(e) =>
                            updateCopies(
                              item.id,
                              Number.parseInt(e.target.value, 10)
                            )
                          }
                          className="h-7 w-14 text-center text-xs tabular-nums"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          onClick={() => updateCopies(item.id, copies + 1)}
                          aria-label={`Increase copies for ${item.name}`}
                        >
                          <Plus className="size-3" />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="items-center justify-between gap-2 pt-2 sm:justify-between">
          <Badge variant="secondary" className="rounded-full text-xs tabular-nums">
            {totalLabels} {t.items.totalLabelsCount}
          </Badge>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t.items.cancel}
            </Button>
            <Button
              type="button"
              disabled={printableItems.length === 0}
              onClick={handlePrint}
              className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
            >
              <Printer className="size-4" />
              <span>{t.items.printBarcodes}</span>
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
