"use client"

import { CheckCircle2, Printer, RotateCcw, Store } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import {
  formatKhr,
  formatUsd,
  type CompletedSale,
} from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface SaleReceiptDialogProps {
  sale: CompletedSale | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onNewSale: () => void
}

export function SaleReceiptDialog({
  sale,
  open,
  onOpenChange,
  onNewSale,
}: SaleReceiptDialogProps) {
  const { t } = useAppSettings()

  if (!sale) return null

  const paymentLabel =
    sale.paymentMethod === "cash"
      ? t.sales.cash
      : sale.paymentMethod === "khqr"
        ? t.sales.khqr
        : t.sales.card

  const totalUnits = sale.lines.reduce((sum, line) => sum + line.quantity, 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-md print:max-h-none print:overflow-visible">
        <DialogHeader className="shrink-0 items-center text-center">
          <div className="mb-1 flex size-11 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/20">
            <CheckCircle2 className="size-6" />
          </div>
          <DialogTitle>{t.sales.receiptTitle}</DialogTitle>
          <DialogDescription>{t.sales.receiptSubtitle}</DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col rounded-xl border bg-muted/30 p-4 text-xs">
          <div className="flex shrink-0 items-center justify-between gap-2 pb-3">
            <div className="flex items-center gap-2">
              <div className="flex size-7 items-center justify-center rounded-md bg-blue-600 text-white">
                <Store className="size-3.5" />
              </div>
              <div className="leading-tight">
                <p className="font-semibold text-foreground">{t.brand.title}</p>
                <p className="text-[11px] text-muted-foreground">
                  {t.brand.subtitle}
                </p>
              </div>
            </div>
            <Badge variant="outline" className="font-mono text-[11px]">
              {sale.invoiceNo}
            </Badge>
          </div>

          <Separator className="my-2.5 shrink-0" />

          <div className="grid shrink-0 grid-cols-2 gap-y-1 text-muted-foreground">
            <span>{t.sales.date}:</span>
            <span className="text-right font-medium text-foreground tabular-nums">
              {sale.date}
            </span>
            <span>{t.sales.customerLabel}:</span>
            <span className="text-right font-medium text-foreground">
              {sale.customerName}
            </span>
            <span>{t.sales.paymentMethod}:</span>
            <span className="text-right font-medium text-foreground">
              {paymentLabel}
            </span>
          </div>

          <Separator className="my-3 shrink-0" />

          <div className="mb-2 flex shrink-0 items-center justify-between text-[11px] font-medium text-muted-foreground">
            <span>
              {totalUnits} {t.sales.itemsCount}
            </span>
            <span className="tabular-nums">
              {sale.lines.length} SKU
            </span>
          </div>

          <div className="max-h-56 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1.5 print:max-h-none print:overflow-visible">
            {sale.lines.map((line) => (
              <div
                key={line.item.id}
                className="flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">
                    {line.item.name}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {line.quantity} × {formatUsd(line.item.price)}
                  </p>
                </div>
                <span className="shrink-0 font-semibold text-foreground tabular-nums">
                  {formatUsd(line.item.price * line.quantity)}
                </span>
              </div>
            ))}
          </div>

          <Separator className="my-3 shrink-0" />

          <div className="shrink-0 space-y-1.5">
            <div className="flex justify-between text-muted-foreground">
              <span>{t.sales.subtotal}</span>
              <span className="tabular-nums">{formatUsd(sale.subtotal)}</span>
            </div>
            {sale.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>
                  {t.sales.discount} ({sale.discountPercent}%)
                </span>
                <span className="tabular-nums">
                  -{formatUsd(sale.discountAmount)}
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between pt-1 text-sm font-bold text-foreground">
              <span>{t.sales.total}</span>
              <div className="text-right tabular-nums">
                <p className="text-blue-600">{formatUsd(sale.total)}</p>
                <p className="text-[11px] font-medium text-muted-foreground">
                  {formatKhr(sale.total)}
                </p>
              </div>
            </div>
            <div className="flex justify-between pt-1 text-muted-foreground">
              <span>{t.sales.paid}</span>
              <span className="font-medium text-foreground tabular-nums">
                {formatUsd(sale.paid)}
              </span>
            </div>
            {sale.change > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>{t.sales.change}</span>
                <span className="font-semibold tabular-nums">
                  {formatUsd(sale.change)} ({formatKhr(sale.change)})
                </span>
              </div>
            )}
          </div>

          <p className="mt-4 shrink-0 text-center text-[11px] text-muted-foreground">
            {t.sales.thankYou}
          </p>
        </div>

        <DialogFooter className="shrink-0 gap-2 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={() => window.print()}
            className="flex-1"
          >
            <Printer className="size-4" />
            {t.sales.printReceipt}
          </Button>
          <Button
            type="button"
            onClick={onNewSale}
            className="flex-1 bg-blue-600 text-white hover:bg-blue-700"
          >
            <RotateCcw className="size-4" />
            {t.sales.newSale}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
