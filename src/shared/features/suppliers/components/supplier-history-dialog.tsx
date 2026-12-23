"use client"

import * as React from "react"
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Building2,
  ChevronDown,
  ChevronRight,
  CreditCard,
  History,
  Landmark,
  Loader2,
  MapPin,
  Package,
  Pencil,
  Phone,
  Scale,
  TrendingDown,
  TrendingUp,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  supplierService,
  type SupplierHistoryResponse,
  type SupplierReceivingRecord,
} from "@/src/shared/apis/services/supplier.service"
import type { Supplier } from "@/src/shared/features/suppliers/data/supplier-data"
import { formatUsd } from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface SupplierHistoryDialogProps {
  supplier: Supplier | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEditSupplier?: (supplier: Supplier) => void
  onComparePrices?: (opts: { supplierId?: string; itemSearch?: string }) => void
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

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

function PaymentBadge({
  paymentType,
}: {
  paymentType: SupplierReceivingRecord["paymentType"]
}) {
  if (paymentType === "bank") {
    return (
      <Badge variant="outline" className="gap-1 text-[11px] font-medium">
        <Landmark className="size-3 text-blue-600" />
        Bank
      </Badge>
    )
  }
  if (paymentType === "credit") {
    return (
      <Badge
        variant="outline"
        className="gap-1 border-amber-500/30 bg-amber-500/10 text-[11px] font-medium text-amber-700 dark:text-amber-300"
      >
        <CreditCard className="size-3" />
        Credit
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

export function SupplierHistoryDialog({
  supplier,
  open,
  onOpenChange,
  onEditSupplier,
  onComparePrices,
}: SupplierHistoryDialogProps) {
  const { t } = useAppSettings()

  const [activeTab, setActiveTab] = React.useState<"history" | "items">("history")
  const [modeFilter, setModeFilter] = React.useState<"all" | "receive" | "return">("all")
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [history, setHistory] = React.useState<SupplierHistoryResponse | null>(null)
  const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>({})

  React.useEffect(() => {
    if (!open || !supplier) return
    setActiveTab("history")
    setPage(1)
    setModeFilter("all")
    setExpandedIds({})
  }, [open, supplier?.id])

  React.useEffect(() => {
    if (!open || !supplier) return

    let cancelled = false
    setLoading(true)
    setError(null)

    supplierService
      .getSupplierHistory(supplier.id, {
        page,
        limit: PAGE_SIZE,
        mode: modeFilter === "all" ? undefined : modeFilter,
      })
      .then((res) => {
        if (cancelled) return
        setHistory(res)
        if (res.data.receivings.length > 0) {
          setExpandedIds((prev) =>
            Object.keys(prev).length > 0
              ? prev
              : { [res.data.receivings[0]!.id]: true },
          )
        }
      })
      .catch((err) => {
        if (cancelled) return
        console.error("Failed to fetch supplier history:", err)
        setError(t.suppliers.historyLoadError)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, supplier, page, modeFilter, t.suppliers.historyLoadError])

  if (!supplier) return null

  const summary = history?.data.summary
  const receivings = history?.data.receivings ?? []
  const suppliedItems = history?.data.suppliedItems ?? []
  const meta = history?.meta
  const balance = Number(history?.data.supplier.balance ?? supplier.balance ?? 0)

  const toggleRow = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-5xl">
        <DialogHeader>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
            <div className="space-y-1">
              <DialogTitle className="flex items-center gap-2 text-base">
                <Building2 className="size-4.5 text-blue-600" />
                <span>{supplier.companyName}</span>
                <Badge variant="secondary" className="font-mono text-[11px]">
                  #{supplier.personId}
                </Badge>
              </DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-3 text-xs">
                {supplier.contactName && <span>{supplier.contactName}</span>}
                {supplier.phoneNumber && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="size-3" />
                    {supplier.phoneNumber}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" />
                  {supplier.location}
                </span>
              </DialogDescription>
            </div>

            <div className="flex items-center gap-2">
              {onComparePrices && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onComparePrices({ supplierId: supplier.id })
                  }}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Scale className="size-3.5 text-blue-600" />
                  <span>{t.suppliers.comparePrices}</span>
                </Button>
              )}
              {onEditSupplier && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEditSupplier(supplier)
                  }}
                  className="h-8 gap-1.5 text-xs"
                >
                  <Pencil className="size-3.5" />
                  <span>{t.suppliers.edit}</span>
                </Button>
              )}
            </div>
          </div>
        </DialogHeader>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.suppliers.totalOrders}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {summary?.totalOrders ?? 0}
            </p>
            {summary && summary.returnOrders > 0 && (
              <p className="text-[11px] text-rose-600 dark:text-rose-400">
                {summary.returnOrders} {t.suppliers.returnsLabel}
              </p>
            )}
          </div>

          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.suppliers.totalPurchased}
            </p>
            <p className="mt-1 text-lg font-bold text-blue-600 tabular-nums dark:text-blue-400">
              {formatUsd(summary?.totalPurchased ?? 0)}
            </p>
            {summary?.lastOrderAt && (
              <p className="truncate text-[11px] text-muted-foreground">
                {formatDate(summary.lastOrderAt)}
              </p>
            )}
          </div>

          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.suppliers.unitsAndItems}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {(summary?.totalUnitsReceived ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {summary?.distinctItemsCount ?? 0} {t.suppliers.itemsCountLabel}
            </p>
          </div>

          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.suppliers.payableBalance}
            </p>
            <p
              className={`mt-1 text-lg font-bold tabular-nums ${
                balance > 0
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {formatUsd(balance)}
            </p>
          </div>
        </div>

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "history" | "items")}
          className="flex min-h-0 flex-1 flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TabsList>
              <TabsTrigger value="history" className="gap-1.5 text-xs">
                <History className="size-3.5" />
                <span>{t.suppliers.tabReceivingHistory}</span>
                {summary && (
                  <Badge variant="secondary" className="h-4.5 px-1.5 text-[10px]">
                    {summary.totalOrders}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="items" className="gap-1.5 text-xs">
                <Package className="size-3.5" />
                <span>{t.suppliers.tabSuppliedItems}</span>
                <Badge variant="secondary" className="h-4.5 px-1.5 text-[10px]">
                  {suppliedItems.length}
                </Badge>
              </TabsTrigger>
            </TabsList>

            {activeTab === "history" && (
              <div className="flex items-center gap-1 rounded-lg border bg-muted/30 p-0.5">
                {(
                  [
                    { key: "all", label: t.suppliers.filterAll },
                    { key: "receive", label: t.suppliers.filterReceive },
                    { key: "return", label: t.suppliers.filterReturn },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setModeFilter(tab.key)
                      setPage(1)
                    }}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      modeFilter === tab.key
                        ? "bg-background text-foreground shadow-2xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}

          {/* TAB 1: Purchase / Receiving History */}
          <TabsContent
            value="history"
            className="mt-0 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden"
          >
            <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border">
              {loading ? (
                <div className="flex items-center justify-center py-14 text-muted-foreground">
                  <Loader2 className="size-5 animate-spin" />
                </div>
              ) : receivings.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <History className="size-5" />
                  </div>
                  <p className="text-sm font-semibold">{t.suppliers.noHistoryTitle}</p>
                  <p className="max-w-xs text-xs text-muted-foreground">
                    {t.suppliers.noHistoryDesc}
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead className="w-8" />
                      <TableHead className="text-xs font-semibold">
                        {t.suppliers.poNumber}
                      </TableHead>
                      <TableHead className="text-xs font-semibold">
                        {t.suppliers.date}
                      </TableHead>
                      <TableHead className="text-xs font-semibold">
                        {t.suppliers.mode}
                      </TableHead>
                      <TableHead className="text-xs font-semibold">
                        {t.suppliers.payment}
                      </TableHead>
                      <TableHead className="text-xs font-semibold">
                        {t.suppliers.employee}
                      </TableHead>
                      <TableHead className="text-right text-xs font-semibold">
                        {t.suppliers.qty}
                      </TableHead>
                      <TableHead className="pr-4 text-right text-xs font-semibold">
                        {t.suppliers.totalCost}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {receivings.map((rec) => {
                      const isExpanded = Boolean(expandedIds[rec.id])
                      return (
                        <React.Fragment key={rec.id}>
                          <TableRow
                            className="cursor-pointer hover:bg-muted/40"
                            onClick={() => toggleRow(rec.id)}
                          >
                            <TableCell className="w-8 pr-0">
                              {isExpanded ? (
                                <ChevronDown className="size-4 text-muted-foreground" />
                              ) : (
                                <ChevronRight className="size-4 text-muted-foreground" />
                              )}
                            </TableCell>
                            <TableCell className="font-mono text-xs font-semibold text-foreground">
                              {rec.poNumber}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground tabular-nums">
                              {formatDateTime(rec.createdAt)}
                            </TableCell>
                            <TableCell>
                              {rec.mode === "receive" ? (
                                <Badge
                                  variant="outline"
                                  className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                                >
                                  <ArrowDownLeft className="size-3" />
                                  {t.suppliers.filterReceive}
                                </Badge>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="gap-1 border-rose-500/30 bg-rose-500/10 text-[11px] font-medium text-rose-700 dark:text-rose-300"
                                >
                                  <ArrowUpRight className="size-3" />
                                  {t.suppliers.filterReturn}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <PaymentBadge paymentType={rec.paymentType} />
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {rec.employeeName || "—"}
                            </TableCell>
                            <TableCell className="text-right text-xs font-medium tabular-nums">
                              {rec.totalUnits.toLocaleString()}
                            </TableCell>
                            <TableCell className="pr-4 text-right text-xs font-semibold tabular-nums">
                              {formatUsd(rec.totalCost)}
                            </TableCell>
                          </TableRow>

                          {isExpanded && (
                            <TableRow className="bg-muted/20 hover:bg-muted/20">
                              <TableCell colSpan={8} className="p-0">
                                <div className="border-t px-6 py-3">
                                  {rec.notes && (
                                    <p className="mb-2 text-xs text-muted-foreground">
                                      <span className="font-medium text-foreground">
                                        Note:
                                      </span>{" "}
                                      {rec.notes}
                                    </p>
                                  )}
                                  <div className="overflow-hidden rounded-lg border bg-background">
                                    <Table>
                                      <TableHeader>
                                        <TableRow className="bg-muted/30 hover:bg-muted/30">
                                          <TableHead className="h-8 text-[11px] font-semibold">
                                            {t.suppliers.itemName}
                                          </TableHead>
                                          <TableHead className="h-8 text-[11px] font-semibold">
                                            {t.suppliers.unit}
                                          </TableHead>
                                          <TableHead className="h-8 text-right text-[11px] font-semibold">
                                            {t.suppliers.qty}
                                          </TableHead>
                                          <TableHead className="h-8 text-right text-[11px] font-semibold">
                                            {t.suppliers.unitCost}
                                          </TableHead>
                                          <TableHead className="h-8 text-right text-[11px] font-semibold">
                                            {t.suppliers.baseCost}
                                          </TableHead>
                                          <TableHead className="h-8 pr-3 text-right text-[11px] font-semibold">
                                            {t.suppliers.lineTotal}
                                          </TableHead>
                                        </TableRow>
                                      </TableHeader>
                                      <TableBody>
                                        {rec.lines.map((line) => (
                                          <TableRow key={line.id} className="h-9">
                                            <TableCell className="py-1.5 text-xs font-medium">
                                              <div>{line.itemName}</div>
                                              {line.upc && (
                                                <span className="font-mono text-[10px] text-muted-foreground">
                                                  {line.upc}
                                                </span>
                                              )}
                                            </TableCell>
                                            <TableCell className="py-1.5 text-xs text-muted-foreground">
                                              {line.unitName}
                                              {line.conversionFactor > 1 && (
                                                <span className="ml-1 text-[10px]">
                                                  (×{line.conversionFactor})
                                                </span>
                                              )}
                                            </TableCell>
                                            <TableCell className="py-1.5 text-right text-xs tabular-nums">
                                              {line.quantity}
                                            </TableCell>
                                            <TableCell className="py-1.5 text-right text-xs tabular-nums">
                                              {formatUsd(line.unitCost)}
                                            </TableCell>
                                            <TableCell className="py-1.5 text-right text-xs text-muted-foreground tabular-nums">
                                              {formatUsd(line.baseUnitCost)}
                                            </TableCell>
                                            <TableCell className="py-1.5 pr-3 text-right text-xs font-semibold tabular-nums">
                                              {formatUsd(line.lineTotal)}
                                            </TableCell>
                                          </TableRow>
                                        ))}
                                      </TableBody>
                                    </Table>
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
                          )}
                        </React.Fragment>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </div>

            {meta && meta.totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {t.suppliers.pageOf} {meta.page} / {meta.totalPages} ({meta.total})
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-7 px-2.5 text-xs"
                  >
                    {t.suppliers.previous}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= meta.totalPages || loading}
                    onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                    className="h-7 px-2.5 text-xs"
                  >
                    {t.suppliers.next}
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>

          {/* TAB 2: Supplied Items & Market Price Benchmark */}
          <TabsContent
            value="items"
            className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border">
              {loading ? (
                <div className="flex items-center justify-center py-14 text-muted-foreground">
                  <Loader2 className="size-5 animate-spin" />
                </div>
              ) : suppliedItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <Package className="size-5" />
                  </div>
                  <p className="text-sm font-semibold">
                    {t.suppliers.noSuppliedItemsTitle}
                  </p>
                  <p className="max-w-xs text-xs text-muted-foreground">
                    {t.suppliers.noSuppliedItemsDesc}
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead className="text-xs font-semibold">
                        {t.suppliers.itemName}
                      </TableHead>
                      <TableHead className="text-right text-xs font-semibold">
                        {t.suppliers.lastPrice}
                      </TableHead>
                      <TableHead className="text-right text-xs font-semibold">
                        {t.suppliers.priceRange}
                      </TableHead>
                      <TableHead className="text-right text-xs font-semibold">
                        {t.suppliers.totalQty}
                      </TableHead>
                      <TableHead className="text-xs font-semibold">
                        {t.suppliers.marketComparison}
                      </TableHead>
                      <TableHead className="pr-4 text-right text-xs font-semibold" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {suppliedItems.map((item) => (
                      <TableRow key={item.itemId} className="h-14">
                        <TableCell>
                          <div className="font-medium text-foreground text-xs">
                            {item.itemName}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                            {item.upc && (
                              <span className="font-mono">{item.upc}</span>
                            )}
                            <span>
                              {item.orderCount} {t.suppliers.ordersCount} •{" "}
                              {formatDate(item.lastReceivedAt)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          <div className="text-xs font-semibold text-foreground">
                            {formatUsd(item.lastBaseUnitCost)}/{item.baseUnit}
                          </div>
                          {item.lastConversionFactor > 1 && (
                            <div className="text-[10px] text-muted-foreground">
                              {formatUsd(item.lastUnitCost)}/{item.lastUnitName}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                          {item.minBaseUnitCost === item.maxBaseUnitCost
                            ? formatUsd(item.minBaseUnitCost)
                            : `${formatUsd(item.minBaseUnitCost)} – ${formatUsd(item.maxBaseUnitCost)}`}
                        </TableCell>
                        <TableCell className="text-right text-xs font-medium tabular-nums">
                          {item.totalBaseQty.toLocaleString()} {item.baseUnit}
                        </TableCell>
                        <TableCell>
                          {item.otherSuppliersCount === 0 ? (
                            <Badge
                              variant="secondary"
                              className="text-[11px] font-normal text-muted-foreground"
                            >
                              {t.suppliers.onlySupplier}
                            </Badge>
                          ) : item.isBestPrice ? (
                            <Badge
                              variant="outline"
                              className="gap-1 border-emerald-500/30 bg-emerald-500/10 text-[11px] font-medium text-emerald-700 dark:text-emerald-300"
                            >
                              <TrendingDown className="size-3" />
                              {t.suppliers.bestPrice} ({item.otherSuppliersCount + 1})
                            </Badge>
                          ) : (
                            <div className="flex flex-col gap-0.5">
                              <Badge
                                variant="outline"
                                className="w-fit gap-1 border-amber-500/30 bg-amber-500/10 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                              >
                                <TrendingUp className="size-3" />+
                                {item.priceDiffPercent.toFixed(1)}% {t.suppliers.higherThanBest}
                              </Badge>
                              <span className="text-[10px] text-muted-foreground">
                                {item.bestSupplierName}:{" "}
                                {formatUsd(item.bestMarketBaseCost)}
                              </span>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="pr-4 text-right">
                          {onComparePrices && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                onOpenChange(false)
                                onComparePrices({ itemSearch: item.itemName })
                              }}
                              className="h-7 gap-1 px-2.5 text-xs"
                            >
                              <Scale className="size-3" />
                              <span>{t.suppliers.compareAction}</span>
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
