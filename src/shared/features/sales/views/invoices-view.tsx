"use client"

import * as React from "react"
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Eye,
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
import { Input } from "@/components/ui/input"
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
  saleService,
  type SaleStatus,
} from "@/src/shared/apis/services/sale.service"
import { printInvoiceDocument } from "@/src/shared/features/sales/components/invoice-document"
import { SaleReceiptDialog } from "@/src/shared/features/sales/components/sale-receipt-dialog"
import {
  type CartLine,
  type CompletedSale,
  formatKhr,
  formatUsd,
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

export function InvoicesView() {
  const { t, khrRate } = useAppSettings()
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
            statusFilter === "completed" || statusFilter === "refunded"
              ? (statusFilter as SaleStatus)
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
    let refunded = 0
    let revenue = 0
    for (const inv of invoices) {
      if (inv.status === "refunded") {
        refunded += 1
      } else {
        completed += 1
        revenue += Number(inv.total) || 0
      }
    }
    return { completed, refunded, revenue }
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
    printInvoiceDocument(completed, completed.khrRate ?? khrRate)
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
            {ip.refundedCount}
          </p>
          <p className="text-2xl font-bold text-rose-600 tabular-nums">
            {pageStats.refunded}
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
                  : statusFilter === "refunded"
                    ? ip.statusRefunded
                    : ip.allStatuses}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{ip.allStatuses}</SelectItem>
              <SelectItem value="completed">{ip.statusCompleted}</SelectItem>
              <SelectItem value="refunded">{ip.statusRefunded}</SelectItem>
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
                  <TableCell colSpan={9} className="py-16 text-center">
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
                  const invKhrRate = inv.khrRate ?? khrRate
                  const itemCount = (inv.lines ?? []).reduce(
                    (sum, l) => sum + (l.quantity || 0),
                    0,
                  )
                  const isRefunded = inv.status === "refunded"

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
                      <TableCell className="text-center">
                        <Badge
                          variant="secondary"
                          className={`rounded-full text-[11px] font-medium ${
                            isRefunded
                              ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          }`}
                        >
                          {isRefunded ? ip.statusRefunded : ip.statusCompleted}
                        </Badge>
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <div className="flex items-center justify-end gap-1">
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
                          {!isRefunded && (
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
