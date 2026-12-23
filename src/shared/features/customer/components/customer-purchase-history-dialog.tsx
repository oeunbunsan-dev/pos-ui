"use client"

import * as React from "react"
import {
  Banknote,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Loader2,
  MapPin,
  Package,
  Pencil,
  Phone,
  QrCode,
  Receipt,
  ShoppingBag,
  Wallet,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  customerService,
  type CustomerPurchaseHistoryResponse,
  type CustomerPurchaseSale,
} from "@/src/shared/apis/services/customer.service"
import type { Customer } from "@/src/shared/features/customer/data/customer-data"
import { formatUsd } from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface CustomerPurchaseHistoryDialogProps {
  customer: Customer | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEditCustomer?: (customer: Customer) => void
  onOpenDebt?: (customer: Customer) => void
}

const PAGE_SIZE = 10

function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
}

function PaymentBadge({ method }: { method: CustomerPurchaseSale["paymentMethod"] }) {
  if (method === "khqr") {
    return (
      <Badge variant="outline" className="gap-1 text-[11px] font-medium">
        <QrCode className="size-3 text-blue-600" />
        KHQR
      </Badge>
    )
  }
  if (method === "card") {
    return (
      <Badge variant="outline" className="gap-1 text-[11px] font-medium">
        <CreditCard className="size-3 text-violet-600" />
        Card
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="gap-1 text-[11px] font-medium">
      <Banknote className="size-3 text-emerald-600" />
      Cash
    </Badge>
  )
}

export function CustomerPurchaseHistoryDialog({
  customer,
  open,
  onOpenChange,
  onEditCustomer,
  onOpenDebt,
}: CustomerPurchaseHistoryDialogProps) {
  const { t } = useAppSettings()

  const [statusFilter, setStatusFilter] = React.useState<"all" | "completed" | "refunded">("all")
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [history, setHistory] = React.useState<CustomerPurchaseHistoryResponse | null>(null)
  const [expandedSaleIds, setExpandedSaleIds] = React.useState<Record<string, boolean>>({})

  React.useEffect(() => {
    if (!open || !customer) return
    setPage(1)
    setStatusFilter("all")
    setExpandedSaleIds({})
  }, [open, customer?.id])

  React.useEffect(() => {
    if (!open || !customer) return

    let cancelled = false
    setLoading(true)
    setError(null)

    customerService
      .getPurchaseHistory(customer.id, {
        page,
        limit: PAGE_SIZE,
        status: statusFilter === "all" ? undefined : statusFilter,
      })
      .then((res) => {
        if (cancelled) return
        setHistory(res)
        if (res.data.sales.length > 0) {
          setExpandedSaleIds((prev) =>
            Object.keys(prev).length > 0 ? prev : { [res.data.sales[0]!.id]: true },
          )
        }
      })
      .catch((err) => {
        if (cancelled) return
        console.error("Failed to fetch customer purchase history:", err)
        setError(t.customers.purchaseHistoryLoadError)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, customer, page, statusFilter, t.customers.purchaseHistoryLoadError])

  if (!customer) return null

  const summary = history?.data.summary
  const sales = history?.data.sales ?? []
  const meta = history?.meta
  const debtBalance = Number(history?.data.customer.debtBalance ?? customer.debtBalance ?? 0)

  const toggleSale = (saleId: string) => {
    setExpandedSaleIds((prev) => ({ ...prev, [saleId]: !prev[saleId] }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-4xl">
        <DialogHeader>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
            <div className="space-y-1">
              <DialogTitle className="flex items-center gap-2 text-base">
                <ShoppingBag className="size-4.5 text-blue-600" />
                <span>{customer.name}</span>
                <Badge variant="secondary" className="font-mono text-[11px]">
                  #{customer.personId}
                </Badge>
              </DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-3 text-xs">
                {customer.phoneNumber && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="size-3" />
                    {customer.phoneNumber}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" />
                  {customer.location}
                </span>
              </DialogDescription>
            </div>

            <div className="flex items-center gap-2">
              {onOpenDebt && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onOpenDebt(customer)
                  }}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Wallet className="size-3.5" />
                  <span>{t.customers.debtAction}</span>
                </Button>
              )}
              {onEditCustomer && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEditCustomer(customer)
                  }}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Pencil className="size-3.5" />
                  <span>{t.customers.edit}</span>
                </Button>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.customers.totalOrders}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {summary?.totalOrders ?? 0}
            </p>
            {summary && summary.refundedOrders > 0 && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400">
                {summary.refundedOrders} {t.customers.refundedLabel}
              </p>
            )}
          </div>

          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.customers.totalSpent}
            </p>
            <p className="mt-1 text-lg font-bold text-blue-600 tabular-nums dark:text-blue-400">
              {formatUsd(summary?.totalSpent ?? 0)}
            </p>
            {summary?.lastPurchaseAt && (
              <p className="truncate text-[11px] text-muted-foreground">
                {formatDateTime(summary.lastPurchaseAt)}
              </p>
            )}
          </div>

          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.customers.itemsBought}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {summary?.totalItemsBought ?? 0}
            </p>
          </div>

          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.customers.outstandingDebt}
            </p>
            <p
              className={`mt-1 text-lg font-bold tabular-nums ${
                debtBalance > 0
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {formatUsd(debtBalance)}
            </p>
          </div>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
            {(["all", "completed", "refunded"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  setStatusFilter(status)
                  setPage(1)
                }}
                className={`h-7 rounded-md px-3 text-xs font-medium transition-colors ${
                  statusFilter === status
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {status === "all"
                  ? t.customers.allLocations
                  : status === "completed"
                    ? t.customers.completedLabel
                    : t.customers.refundedLabel}
              </button>
            ))}
          </div>

          {meta && meta.total > 0 && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {meta.total} {t.customers.ordersCount}
            </span>
          )}
        </div>

        {/* Sales List */}
        <div className="min-h-0 flex-1 overflow-auto rounded-xl border">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-14 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-blue-600" />
              <span>Loading purchase history...</span>
            </div>
          ) : error ? (
            <div className="py-12 text-center text-sm text-destructive">{error}</div>
          ) : sales.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Receipt className="size-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                {t.customers.noPurchasesTitle}
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {t.customers.noPurchasesDesc}
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {sales.map((sale) => {
                const isExpanded = Boolean(expandedSaleIds[sale.id])
                return (
                  <div key={sale.id} className="bg-background">
                    <button
                      type="button"
                      onClick={() => toggleSale(sale.id)}
                      className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/35"
                    >
                      <div className="flex items-center gap-2.5">
                        {isExpanded ? (
                          <ChevronDown className="size-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="size-4 text-muted-foreground" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-foreground">
                              {sale.invoiceNo}
                            </span>
                            {sale.status === "refunded" ? (
                              <Badge
                                variant="outline"
                                className="border-rose-500/30 bg-rose-500/10 text-[10px] text-rose-700 dark:text-rose-300"
                              >
                                {t.customers.refundedLabel}
                              </Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-700 dark:text-emerald-300"
                              >
                                {t.customers.completedLabel}
                              </Badge>
                            )}
                            <PaymentBadge method={sale.paymentMethod} />
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {formatDateTime(sale.createdAt)}
                            {sale.employeeName ? ` · ${sale.employeeName}` : ""}
                            {` · ${sale.lines.length} ${t.customers.lineItemsLabel}`}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-bold text-foreground tabular-nums">
                          {formatUsd(sale.total)}
                        </p>
                        <div className="flex items-center justify-end gap-2 text-[11px] tabular-nums">
                          <span className="text-muted-foreground">
                            Paid {formatUsd(sale.paid)}
                          </span>
                          {sale.remainingDebt > 0 && (
                            <span className="font-medium text-rose-600 dark:text-rose-400">
                              Debt {formatUsd(sale.remainingDebt)}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="border-t bg-muted/20 px-4 py-2.5">
                        {sale.lines.length === 0 ? (
                          <p className="py-2 text-xs text-muted-foreground">
                            No line items recorded.
                          </p>
                        ) : (
                          <Table>
                            <TableHeader>
                              <TableRow className="hover:bg-transparent">
                                <TableHead className="h-8 text-[11px]">
                                  {t.items.name}
                                </TableHead>
                                <TableHead className="h-8 text-right text-[11px]">
                                  {t.items.quantity}
                                </TableHead>
                                <TableHead className="h-8 text-right text-[11px]">
                                  {t.items.sellingPrice}
                                </TableHead>
                                <TableHead className="h-8 text-right text-[11px]">
                                  {t.receiving.totalCol}
                                </TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {sale.lines.map((line) => (
                                <TableRow key={line.id} className="hover:bg-transparent">
                                  <TableCell className="py-1.5 text-xs font-medium">
                                    <span className="inline-flex items-center gap-1.5">
                                      <Package className="size-3 text-muted-foreground" />
                                      <span>{line.itemName}</span>
                                    </span>
                                  </TableCell>
                                  <TableCell className="py-1.5 text-right text-xs tabular-nums">
                                    {line.quantity}{" "}
                                    <span className="text-muted-foreground">
                                      {line.unitName}
                                    </span>
                                  </TableCell>
                                  <TableCell className="py-1.5 text-right text-xs tabular-nums">
                                    {formatUsd(line.unitPrice)}
                                  </TableCell>
                                  <TableCell className="py-1.5 text-right text-xs font-semibold tabular-nums">
                                    {formatUsd(line.lineTotal)}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}

                        {sale.discountAmount > 0 && (
                          <div className="mt-1.5 flex justify-end gap-4 border-t pt-1.5 text-[11px] text-muted-foreground tabular-nums">
                            <span>Subtotal: {formatUsd(sale.subtotal)}</span>
                            <span>
                              Discount ({sale.discountPercent}%): -
                              {formatUsd(sale.discountAmount)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-muted-foreground tabular-nums">
              Page {meta.page} / {meta.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 text-xs"
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages || loading}
                onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                className="h-8 text-xs"
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
