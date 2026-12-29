"use client"

import * as React from "react"
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Printer,
  RotateCcw,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  InvoicePageSheet,
  paginateInvoiceLines,
  printInvoiceDocument,
} from "@/src/shared/features/sales/components/invoice-document"
import type {
  CompletedSale,
  SaleCurrency,
} from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface SaleReceiptDialogProps {
  sale: CompletedSale | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onNewSale: () => void
  currency?: SaleCurrency
  primaryActionLabel?: string
}

export function SaleReceiptDialog({
  sale,
  open,
  onOpenChange,
  onNewSale,
  currency = "usd",
  primaryActionLabel,
}: SaleReceiptDialogProps) {
  const { t, khrRate, invoiceConfig } = useAppSettings()
  const [pageState, setPageState] = React.useState<{
    invoiceNo: string | null
    index: number
  }>({ invoiceNo: null, index: 0 })
  const [currencyOverride, setCurrencyOverride] = React.useState<{
    invoiceNo: string | null
    currency: SaleCurrency
  } | null>(null)

  const pages = React.useMemo(
    () => (sale ? paginateInvoiceLines(sale.lines, invoiceConfig.rowsPerPage) : []),
    [sale, invoiceConfig.rowsPerPage],
  )

  if (!sale) return null

  const activeKhrRate = sale.khrRate ?? khrRate
  const activeCurrency: SaleCurrency =
    currencyOverride && currencyOverride.invoiceNo === sale.invoiceNo
      ? currencyOverride.currency
      : currency
  const rawPageIndex =
    pageState.invoiceNo === sale.invoiceNo ? pageState.index : 0
  const safePageIndex = Math.min(rawPageIndex, Math.max(0, pages.length - 1))
  const activePage = pages[safePageIndex]

  const handlePrint = () => {
    printInvoiceDocument(sale, activeKhrRate, invoiceConfig, activeCurrency)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[94vh] flex-col overflow-hidden sm:max-w-[700px] print:max-h-none print:overflow-visible">
        <DialogHeader className="shrink-0 flex-row items-center justify-between gap-3 space-y-0 border-b pb-3 text-left">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/20">
              <CheckCircle2 className="size-5" />
            </div>
            <div>
              <DialogTitle className="text-base">{t.sales.receiptTitle}</DialogTitle>
              <DialogDescription className="text-xs">
                {t.sales.receiptSubtitle}
              </DialogDescription>
            </div>
          </div>

          <div className="mr-6 flex items-center gap-2">
            <div
              role="group"
              aria-label={t.sales.currency}
              className="flex items-center rounded-lg border bg-muted/60 p-0.5"
            >
              <button
                type="button"
                onClick={() =>
                  setCurrencyOverride({
                    invoiceNo: sale.invoiceNo,
                    currency: "usd",
                  })
                }
                aria-pressed={activeCurrency === "usd"}
                className={`h-6 rounded-md px-2 text-[11px] font-semibold transition-colors ${
                  activeCurrency === "usd"
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                $ USD
              </button>
              <button
                type="button"
                onClick={() =>
                  setCurrencyOverride({
                    invoiceNo: sale.invoiceNo,
                    currency: "khr",
                  })
                }
                aria-pressed={activeCurrency === "khr"}
                className={`h-6 rounded-md px-2 text-[11px] font-semibold transition-colors ${
                  activeCurrency === "khr"
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                ៛ KHR
              </button>
            </div>

            {pages.length > 1 && (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-7"
                  disabled={safePageIndex === 0}
                  onClick={() =>
                    setPageState({
                      invoiceNo: sale.invoiceNo,
                      index: Math.max(0, safePageIndex - 1),
                    })
                  }
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <span className="min-w-[62px] text-center text-xs font-medium tabular-nums text-muted-foreground">
                  {safePageIndex + 1} / {pages.length}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-7"
                  disabled={safePageIndex >= pages.length - 1}
                  onClick={() =>
                    setPageState({
                      invoiceNo: sale.invoiceNo,
                      index: Math.min(pages.length - 1, safePageIndex + 1),
                    })
                  }
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            )}
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg bg-muted/40 p-3">
          {activePage && (
            <InvoicePageSheet
              sale={sale}
              page={activePage}
              khrRate={activeKhrRate}
              currency={activeCurrency}
              config={invoiceConfig}
            />
          )}
        </div>

        <DialogFooter className="shrink-0 gap-2 pt-1 sm:justify-between">
          <Button
            type="button"
            variant="outline"
            onClick={handlePrint}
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
            {!primaryActionLabel && <RotateCcw className="size-4" />}
            {primaryActionLabel ?? t.sales.newSale}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
