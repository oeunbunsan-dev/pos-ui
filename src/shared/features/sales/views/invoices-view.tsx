"use client"

import * as React from "react"
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  Loader2,
  Printer,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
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
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "@/components/ui/toast"
import {
  type SaleApiRecord,
  type SalePaymentMethod,
  saleService,
} from "@/src/shared/apis/services/sale.service"
import { printInvoiceDocument } from "@/src/shared/features/sales/components/invoice-document"
import { SaleReceiptDialog } from "@/src/shared/features/sales/components/sale-receipt-dialog"
import {
  type CartLine,
  type CompletedSale,
  formatKhr,
  formatUsd,
  toKhrAmount,
} from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { getApiErrorMessage } from "@/src/shared/utils/api-error"

const PAGE_SIZE = 15

function formatInvoiceDate(raw: string): string {
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return raw
  return d.toLocaleString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function toCompletedSale(
  record: SaleApiRecord,
  fallbackKhrRate: number,
  walkInLabel: string,
): CompletedSale {
  const lines: CartLine[] = (record.lines ?? []).map((line, idx) => {
    const unitPrice = Number(line.unitPrice) || 0
    const discountValue = Number(line.discountValue ?? 0)
    const discountAmount = Number(line.discountAmount ?? 0)
    return {
      lineKey: `${line.id}-${idx}`,
      item: {
        id: line.itemId,
        name: line.itemName,
        upc: "",
        category: "",
        baseUnit: line.unitName ?? "pcs",
        price: unitPrice,
        stock: null,
        accent: "blue",
      },
      unitId: line.itemUnitId ?? null,
      unitName: line.unitName ?? "pcs",
      conversionFactor: line.conversionFactor ?? 1,
      unitPrice,
      quantity: line.quantity,
      discountType: line.discountType === "amount" ? "amount" : "percent",
      discountValue: Number.isFinite(discountValue) ? discountValue : 0,
      discountAmount: Number.isFinite(discountAmount) ? discountAmount : 0,
    }
  })

  return {
    invoiceNo: record.invoiceNo,
    date: formatInvoiceDate(record.createdAt),
    createdAt: record.createdAt,
    customerName: record.customerName || walkInLabel,
    sellerName: record.employeeName ?? undefined,
    paymentMethod: record.paymentMethod,
    lines,
    subtotal: Number(record.subtotal) || 0,
    discountPercent: Number(record.discountPercent) || 0,
    discountAmount: Number(record.discountAmount) || 0,
    total: Number(record.total) || 0,
    previousDebt: Number(record.previousDebt ?? 0) || 0,
    totalDebt: Number(record.totalDebt ?? record.total) || 0,
    remainingDebt: Number(record.remainingDebt ?? 0) || 0,
    khrRate: record.khrRate ?? fallbackKhrRate,
    paid: Number(record.paid) || 0,
    change: Number(record.change) || 0,
  }
}

// Temporarily hide Refund action button on /invoices; set to true to re-enable
const SHOW_REFUND_ACTION = false

interface RepayInvoiceDialogProps {
  invoice: SaleApiRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
  khrRate: number
  isKm: boolean
  walkInLabel: string
  onRepaid: (updated: SaleApiRecord) => void
}

function RepayInvoiceDialog({
  invoice,
  open,
  onOpenChange,
  khrRate,
  isKm,
  walkInLabel,
  onRepaid,
}: RepayInvoiceDialogProps) {
  const remainingUsd = Math.max(0, Number(invoice?.remainingDebt ?? 0) || 0)
  const effectiveRate = invoice?.khrRate ?? (khrRate > 0 ? khrRate : 4100)
  const remainingKhr = toKhrAmount(remainingUsd, effectiveRate)
  const fullKhrAmount =
    remainingKhr > 0 ? remainingKhr : Math.round(remainingUsd * effectiveRate)

  const [currency, setCurrency] = React.useState<"usd" | "khr">("khr")
  const [amountInput, setAmountInput] = React.useState(
    fullKhrAmount > 0 ? String(fullKhrAmount) : ""
  )
  const [paymentMethod, setPaymentMethod] =
    React.useState<SalePaymentMethod>("cash")
  const [note, setNote] = React.useState("")
  const [error, setError] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  if (!invoice) return null

  const isKhr = currency === "khr"
  const parsedAmount = Number.parseFloat(amountInput)
  const isFullKhrRepayment =
    isKhr &&
    Number.isFinite(parsedAmount) &&
    fullKhrAmount > 0 &&
    parsedAmount === fullKhrAmount
  const usdAmount =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? isFullKhrRepayment
        ? remainingUsd
        : isKhr
          ? Number((parsedAmount / effectiveRate).toFixed(2))
          : Number(parsedAmount.toFixed(2))
      : 0

  const handleCurrencyToggle = (next: "usd" | "khr") => {
    if (next === currency) return
    if (Number.isFinite(parsedAmount) && parsedAmount > 0) {
      setAmountInput(
        next === "khr"
          ? String(
              toKhrAmount(parsedAmount, effectiveRate) ||
                Math.round(parsedAmount * effectiveRate)
            )
          : isFullKhrRepayment
            ? remainingUsd.toFixed(2)
            : (parsedAmount / effectiveRate).toFixed(2)
      )
    }
    setCurrency(next)
  }

  const handlePayFull = () => {
    setError("")
    setAmountInput(
      isKhr ? String(fullKhrAmount) : remainingUsd.toFixed(2)
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    if (usdAmount <= 0) {
      setError(
        isKm
          ? "សូមបញ្ចូលចំនួនប្រាក់សងឱ្យធំជាង 0"
          : "Please enter a repayment amount greater than 0"
      )
      return
    }
    if (usdAmount > Number((remainingUsd + 0.01).toFixed(2))) {
      setError(
        isKm
          ? `ចំនួនប្រាក់សងលើសពីប្រាក់ជំពាក់ (${formatUsd(remainingUsd)})`
          : `Repayment amount exceeds remaining debt (${formatUsd(remainingUsd)})`
      )
      return
    }

    setError("")
    setIsSubmitting(true)
    try {
      const updated = await saleService.repaySale(invoice.id, {
        amount: Math.min(usdAmount, remainingUsd),
        paymentMethod,
        note: note.trim() || null,
      })
      onRepaid(updated)
      onOpenChange(false)
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          isKm
            ? "មិនអាចកត់ត្រាការសងប្រាក់បានទេ។"
            : "Unable to record repayment. Please try again."
        )
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmitting) onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Banknote className="size-4 text-emerald-600" />
            <span>{isKm ? "សងប្រាក់ជំពាក់វិក្កយបត្រ" : "Repay Invoice Debt"}</span>
          </DialogTitle>
          <DialogDescription>
            <span className="font-mono font-semibold text-foreground">
              {invoice.invoiceNo}
            </span>{" "}
            · {invoice.customerName || walkInLabel}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5 rounded-lg border bg-muted/30 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {isKm ? "ប្រាក់សរុប" : "Invoice Total"}
              </span>
              <span className="font-medium tabular-nums">
                {formatUsd(Number(invoice.total) || 0)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">
                {isKm ? "ប្រាក់ទទួលបានរួច" : "Paid So Far"}
              </span>
              <span className="font-medium tabular-nums">
                {formatUsd(Number(invoice.paid) || 0)}
              </span>
            </div>
            <div className="flex items-baseline justify-between border-t pt-1.5">
              <span className="font-semibold text-rose-600 dark:text-rose-400">
                {isKm ? "ប្រាក់ជំពាក់នៅសល់" : "Remaining Debt"}
              </span>
              <div className="text-right tabular-nums">
                <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
                  {formatUsd(remainingUsd)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {formatKhr(remainingUsd, effectiveRate)}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="repay-amount" className="text-xs font-medium">
                {isKm ? "ចំនួនប្រាក់សង" : "Repayment Amount"} (
                {isKhr ? "៛" : "$"})
              </Label>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  disabled={isSubmitting}
                  onClick={handlePayFull}
                  className="h-6 px-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/10 hover:text-emerald-800 dark:text-emerald-300"
                >
                  {isKm ? "សងទាំងអស់" : "Pay Full"}
                </Button>
                <div className="inline-flex items-center rounded-md border bg-muted/60 p-0.5">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleCurrencyToggle("usd")}
                    className={`h-5 rounded px-2 text-[10px] font-semibold transition-colors ${
                      !isKhr
                        ? "bg-blue-600 text-white"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    $ USD
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleCurrencyToggle("khr")}
                    className={`h-5 rounded px-2 text-[10px] font-semibold transition-colors ${
                      isKhr
                        ? "bg-blue-600 text-white"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    ៛ KHR
                  </button>
                </div>
              </div>
            </div>

            <Input
              id="repay-amount"
              type="number"
              step="any"
              min={0}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              placeholder={isKhr ? "0" : "0.00"}
              className="text-right font-semibold tabular-nums"
              autoFocus
              disabled={isSubmitting}
            />
            {usdAmount > 0 && (
              <p className="text-right text-[11px] text-muted-foreground tabular-nums">
                {isKhr
                  ? `≈ ${formatUsd(usdAmount)}`
                  : `≈ ${formatKhr(usdAmount, effectiveRate)}`}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label className="text-xs font-medium">
                {isKm ? "វិធីទូទាត់" : "Payment Method"}
              </Label>
              <Select
                value={paymentMethod}
                onValueChange={(v) => {
                  if (v === "cash" || v === "khqr" || v === "card") {
                    setPaymentMethod(v)
                  }
                }}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">
                    {isKm ? "សាច់ប្រាក់" : "Cash"}
                  </SelectItem>
                  <SelectItem value="khqr">KHQR</SelectItem>
                  <SelectItem value="card">
                    {isKm ? "កាតធនាគារ" : "Card"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="repay-note" className="text-xs font-medium">
                {isKm ? "កំណត់ចំណាំ (ស្រេចចិត្ត)" : "Note (Optional)"}
              </Label>
              <Input
                id="repay-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={isKm ? "ឧ. សងតាម ABA..." : "e.g. Paid via ABA..."}
                maxLength={255}
                className="h-9 text-xs"
                disabled={isSubmitting}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}

          <DialogFooter className="pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              {isKm ? "បោះបង់" : "Cancel"}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || usdAmount <= 0}
              className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {isSubmitting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Banknote className="size-4" />
              )}
              <span>{isKm ? "បញ្ជាក់ការសងប្រាក់" : "Confirm Repayment"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function InvoicesView() {
  const { t, locale, khrRate, invoiceConfig } = useAppSettings()
  const isKm = locale === "km"
  const ip = t.invoicesPage

  const [invoices, setInvoices] = React.useState<SaleApiRecord[]>([])
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const [loading, setLoading] = React.useState(true)
  const [refreshKey, setRefreshKey] = React.useState(0)

  const [searchInput, setSearchInput] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<string>("all")
  const [fromDate, setFromDate] = React.useState("")
  const [toDate, setToDate] = React.useState("")

  const [selectedSale, setSelectedSale] = React.useState<CompletedSale | null>(
    null,
  )
  const [receiptOpen, setReceiptOpen] = React.useState(false)

  const [refundTarget, setRefundTarget] = React.useState<SaleApiRecord | null>(
    null,
  )
  const [refunding, setRefunding] = React.useState(false)
  const [repayTarget, setRepayTarget] = React.useState<SaleApiRecord | null>(
    null,
  )

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setPage(1)
    }, 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  React.useEffect(() => {
    let active = true
    const fetchInvoices = async () => {
      setLoading(true)
      try {
        const res = await saleService.listSales({
          search: debouncedSearch || undefined,
          status:
            statusFilter === "completed" || statusFilter === "in_debt"
              ? "completed"
              : statusFilter === "refunded"
                ? "refunded"
                : undefined,
          debtStatus:
            statusFilter === "in_debt"
              ? "in_debt"
              : statusFilter === "completed"
                ? "paid"
                : undefined,
          from: fromDate ? new Date(`${fromDate}T00:00:00`).toISOString() : undefined,
          to: toDate ? new Date(`${toDate}T23:59:59.999`).toISOString() : undefined,
          page,
          limit: PAGE_SIZE,
        })
        if (!active) return
        setInvoices(res.data)
        setTotal(res.meta.total)
        setTotalPages(Math.max(1, res.meta.totalPages))
      } catch (error) {
        if (!active) return
        toast.add({
          type: "error",
          title: ip.loadErrorTitle,
          description: getApiErrorMessage(error),
        })
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void fetchInvoices()
    return () => {
      active = false
    }
  }, [
    debouncedSearch,
    fromDate,
    ip.loadErrorTitle,
    page,
    refreshKey,
    statusFilter,
    toDate,
  ])

  const pageStats = React.useMemo(() => {
    let completed = 0
    let inDebt = 0
    let refunded = 0
    let revenue = 0
    for (const inv of invoices) {
      if (inv.status === "refunded") {
        refunded += 1
      } else {
        const debt = Math.max(0, Number(inv.remainingDebt ?? 0) || 0)
        if (debt > 0) {
          inDebt += 1
        } else {
          completed += 1
        }
        revenue += Number(inv.total) || 0
      }
    }
    return { completed, inDebt, refunded, revenue }
  }, [invoices])

  const hasFilters = Boolean(
    searchInput.trim() || statusFilter !== "all" || fromDate || toDate,
  )

  const handleResetFilters = () => {
    setSearchInput("")
    setDebouncedSearch("")
    setStatusFilter("all")
    setFromDate("")
    setToDate("")
    setPage(1)
  }

  const handleViewInvoice = (record: SaleApiRecord) => {
    setSelectedSale(
      toCompletedSale(record, khrRate, t.sales.walkInCustomer),
    )
    setReceiptOpen(true)
  }

  const handlePrintInvoice = (record: SaleApiRecord) => {
    const completed = toCompletedSale(record, khrRate, t.sales.walkInCustomer)
    printInvoiceDocument(completed, completed.khrRate ?? khrRate, invoiceConfig)
  }

  const handleConfirmRefund = async () => {
    if (!refundTarget || refunding) return
    setRefunding(true)
    try {
      await saleService.refundSale(refundTarget.id)
      toast.add({
        type: "success",
        title: ip.refundSuccessTitle,
        description: ip.refundSuccessDesc.replace(
          "{invoiceNo}",
          refundTarget.invoiceNo,
        ),
      })
      setRefundTarget(null)
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      toast.add({
        type: "error",
        title: ip.refundErrorTitle,
        description: getApiErrorMessage(error),
      })
    } finally {
      setRefunding(false)
    }
  }

  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const rangeEnd = Math.min(total, page * PAGE_SIZE)

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {ip.title}
          </h1>
          <p className="text-sm text-muted-foreground">{ip.subtitle}</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading}
          onClick={() => setRefreshKey((prev) => prev + 1)}
          className="w-fit gap-1.5"
        >
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>{ip.refresh}</span>
        </Button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="gap-1 rounded-xl border bg-card p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted-foreground">
            {ip.totalInvoices}
          </p>
          <p className="text-2xl font-bold text-foreground tabular-nums">
            {total.toLocaleString()}
          </p>
        </Card>
        <Card className="gap-1 rounded-xl border bg-card p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted-foreground">
            {ip.pageRevenue}
          </p>
          <p className="text-2xl font-bold text-blue-600 tabular-nums">
            {formatUsd(pageStats.revenue)}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            {formatKhr(pageStats.revenue, khrRate)}
          </p>
        </Card>
        <Card className="gap-1 rounded-xl border bg-card p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted-foreground">
            {ip.completedCount}
          </p>
          <p className="text-2xl font-bold text-emerald-600 tabular-nums">
            {pageStats.completed}
          </p>
        </Card>
        <Card className="gap-1 rounded-xl border bg-card p-4 shadow-2xs">
          <p className="text-xs font-medium text-muted-foreground">
            {SHOW_REFUND_ACTION
              ? ip.refundedCount
              : isKm
                ? "វិក្កយបត្រជំពាក់"
                : "In Debt"}
          </p>
          <p
            className={`text-2xl font-bold tabular-nums ${
              SHOW_REFUND_ACTION ? "text-rose-600" : "text-amber-600"
            }`}
          >
            {SHOW_REFUND_ACTION ? pageStats.refunded : pageStats.inDebt}
          </p>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card className="rounded-xl border bg-card p-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={ip.searchPlaceholder}
              className="h-9 bg-muted/40 pl-9 focus-visible:bg-background"
            />
          </div>

          <Select
            value={statusFilter}
            onValueChange={(value) => {
              if (!value) return
              setStatusFilter(value)
              setPage(1)
            }}
          >
            <SelectTrigger className="h-9 w-40 bg-background text-xs">
              <SelectValue>
                {statusFilter === "completed"
                  ? ip.statusCompleted
                  : statusFilter === "in_debt"
                    ? isKm
                      ? "ជំពាក់"
                      : "In Debt"
                    : statusFilter === "refunded"
                      ? ip.statusRefunded
                      : ip.allStatuses}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{ip.allStatuses}</SelectItem>
              <SelectItem value="completed">{ip.statusCompleted}</SelectItem>
              <SelectItem value="in_debt">
                {isKm ? "ជំពាក់" : "In Debt"}
              </SelectItem>
              {SHOW_REFUND_ACTION && (
                <SelectItem value="refunded">{ip.statusRefunded}</SelectItem>
              )}
            </SelectContent>
          </Select>

          <div className="flex items-center gap-1.5">
            <Input
              type="date"
              value={fromDate}
              aria-label={ip.fromDate}
              onChange={(e) => {
                setFromDate(e.target.value)
                setPage(1)
              }}
              className="h-9 w-36 bg-background text-xs"
            />
            <span className="text-xs text-muted-foreground">–</span>
            <Input
              type="date"
              value={toDate}
              aria-label={ip.toDate}
              onChange={(e) => {
                setToDate(e.target.value)
                setPage(1)
              }}
              className="h-9 w-36 bg-background text-xs"
            />
          </div>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResetFilters}
              className="h-9 gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
              <span>{ip.clearFilters}</span>
            </Button>
          )}
        </div>
      </Card>

      {/* Invoices Table */}
      <Card className="gap-0 overflow-hidden rounded-xl border bg-card py-0 shadow-xs">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="border-b bg-muted/40 hover:bg-muted/40">
                <TableHead className="pl-5 text-xs font-semibold text-muted-foreground">
                  {ip.colInvoiceNo}
                </TableHead>
                <TableHead className="text-xs font-semibold text-muted-foreground">
                  {ip.colDate}
                </TableHead>
                <TableHead className="text-xs font-semibold text-muted-foreground">
                  {ip.colCustomer}
                </TableHead>
                <TableHead className="text-xs font-semibold text-muted-foreground">
                  {ip.colSeller}
                </TableHead>
                <TableHead className="text-center text-xs font-semibold text-muted-foreground">
                  {ip.colItems}
                </TableHead>
                <TableHead className="text-right text-xs font-semibold text-muted-foreground">
                  {ip.colTotal}
                </TableHead>
                <TableHead className="text-right text-xs font-semibold text-muted-foreground">
                  {ip.colPaid}
                </TableHead>
                <TableHead className="text-right text-xs font-semibold text-muted-foreground">
                  {isKm ? "ប្រាក់ជំពាក់" : "Debt"}
                </TableHead>
                <TableHead className="text-center text-xs font-semibold text-muted-foreground">
                  {ip.colStatus}
                </TableHead>
                <TableHead className="pr-5 text-right text-xs font-semibold text-muted-foreground">
                  {ip.colActions}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 8 }).map((_, idx) => (
                  <TableRow key={idx} className="h-14">
                    <TableCell className="pl-5">
                      <Skeleton className="h-4 w-28" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-32" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-28" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                    <TableCell className="text-center">
                      <Skeleton className="mx-auto h-5 w-10 rounded-full" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Skeleton className="ml-auto h-4 w-16" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Skeleton className="ml-auto h-4 w-16" />
                    </TableCell>
                    <TableCell className="text-right">
                      <Skeleton className="ml-auto h-4 w-16" />
                    </TableCell>
                    <TableCell className="text-center">
                      <Skeleton className="mx-auto h-5 w-20 rounded-full" />
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <Skeleton className="ml-auto h-7 w-24" />
                    </TableCell>
                  </TableRow>
                ))
              ) : invoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-16 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                        <ReceiptText className="size-5" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">
                        {ip.emptyTitle}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {ip.emptyDesc}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                invoices.map((inv) => {
                  const invTotal = Number(inv.total) || 0
                  const invPaid = Number(inv.paid) || 0
                  const invDebt = Math.max(0, Number(inv.remainingDebt ?? 0) || 0)
                  const invKhrRate = inv.khrRate ?? khrRate
                  const itemCount = (inv.lines ?? []).reduce(
                    (sum, l) => sum + (l.quantity || 0),
                    0,
                  )
                  const isRefunded = inv.status === "refunded"
                  const hasDebt = !isRefunded && invDebt > 0

                  return (
                    <TableRow
                      key={inv.id}
                      className="h-14 border-b border-dashed transition-colors hover:bg-muted/30"
                    >
                      <TableCell className="pl-5">
                        <button
                          type="button"
                          onClick={() => handleViewInvoice(inv)}
                          className="font-mono text-xs font-semibold text-blue-600 hover:underline"
                        >
                          {inv.invoiceNo}
                        </button>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {formatInvoiceDate(inv.createdAt)}
                      </TableCell>
                      <TableCell className="text-sm font-medium text-foreground">
                        {inv.customerName || t.sales.walkInCustomer}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {inv.employeeName || "—"}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="secondary"
                          className="rounded-full text-[11px] tabular-nums"
                        >
                          {itemCount}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        <p className="text-sm font-semibold text-foreground">
                          {formatUsd(invTotal)}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {formatKhr(invTotal, invKhrRate)}
                        </p>
                      </TableCell>
                      <TableCell className="text-right text-xs font-medium text-muted-foreground tabular-nums">
                        {formatUsd(invPaid)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {hasDebt ? (
                          <div>
                            <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                              {formatUsd(invDebt)}
                            </p>
                            <p className="text-[10px] text-rose-500/80 dark:text-rose-400/80">
                              {formatKhr(invDebt, invKhrRate)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground/60">
                            —
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="secondary"
                          className={`rounded-full text-[11px] font-medium ${
                            isRefunded
                              ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                              : hasDebt
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {isRefunded
                            ? ip.statusRefunded
                            : hasDebt
                              ? isKm
                                ? "ជំពាក់"
                                : "In Debt"
                              : ip.statusCompleted}
                        </Badge>
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {hasDebt && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setRepayTarget(inv)}
                              title={isKm ? "សងប្រាក់ជំពាក់" : "Repay debt"}
                              className="h-7 gap-1 border-emerald-500/40 bg-emerald-500/10 px-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 hover:text-emerald-800 dark:text-emerald-300"
                            >
                              <Banknote className="size-3.5" />
                              <span>{isKm ? "សងប្រាក់" : "Repay"}</span>
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => handleViewInvoice(inv)}
                            title={ip.viewInvoice}
                            aria-label={`${ip.viewInvoice} ${inv.invoiceNo}`}
                            className="size-7"
                          >
                            <Eye className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => handlePrintInvoice(inv)}
                            title={ip.printInvoice}
                            aria-label={`${ip.printInvoice} ${inv.invoiceNo}`}
                            className="size-7"
                          >
                            <Printer className="size-3.5" />
                          </Button>
                          {SHOW_REFUND_ACTION && !isRefunded && (
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              onClick={() => setRefundTarget(inv)}
                              title={ip.refundInvoice}
                              aria-label={`${ip.refundInvoice} ${inv.invoiceNo}`}
                              className="size-7 text-rose-600 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-700"
                            >
                              <RotateCcw className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {total > 0 && (
          <div className="flex flex-col items-center justify-between gap-2 border-t bg-muted/20 px-5 py-3 sm:flex-row">
            <span className="text-xs text-muted-foreground tabular-nums">
              {rangeStart}–{rangeEnd} / {total.toLocaleString()}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-7"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage(1)}
                  aria-label="First page"
                >
                  <ChevronsLeft className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-7"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="size-3.5" />
                </Button>
                <span className="px-2 text-xs font-medium tabular-nums text-muted-foreground">
                  {page} / {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-7"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Next page"
                >
                  <ChevronRight className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="size-7"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage(totalPages)}
                  aria-label="Last page"
                >
                  <ChevronsRight className="size-3.5" />
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Invoice Preview & Print Dialog */}
      <SaleReceiptDialog
        sale={selectedSale}
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        onNewSale={() => setReceiptOpen(false)}
        primaryActionLabel={ip.closeReceipt}
      />

      {/* Repay Invoice Debt Dialog */}
      <RepayInvoiceDialog
        key={repayTarget ? `repay-${repayTarget.id}` : "repay-closed"}
        invoice={repayTarget}
        open={Boolean(repayTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setRepayTarget(null)
        }}
        khrRate={khrRate}
        isKm={isKm}
        walkInLabel={t.sales.walkInCustomer}
        onRepaid={(updated) => {
          setInvoices((prev) =>
            prev.map((inv) => (inv.id === updated.id ? updated : inv))
          )
          toast.add({
            type: "success",
            title: isKm ? "បានកត់ត្រាការសងប្រាក់" : "Repayment recorded",
            description: `${updated.invoiceNo} · ${
              isKm ? "នៅសល់" : "Remaining"
            } ${formatUsd(Number(updated.remainingDebt ?? 0) || 0)}`,
          })
        }}
      />

      {/* Refund Confirmation Dialog */}
      <AlertDialog
        open={Boolean(refundTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !refunding) setRefundTarget(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{ip.refundConfirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {ip.refundConfirmDesc.replace(
                "{invoiceNo}",
                refundTarget?.invoiceNo ?? "",
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={refunding}>
              {ip.refundConfirmCancel}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={refunding}
              onClick={() => void handleConfirmRefund()}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {ip.refundConfirmAction}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
