"use client"

import * as React from "react"
import {
  Award,
  Loader2,
  MapPin,
  Package,
  Scale,
  Search,
  TrendingUp,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  supplierService,
  type SupplierPriceComparisonResponse,
} from "@/src/shared/apis/services/supplier.service"
import type { Supplier } from "@/src/shared/features/suppliers/data/supplier-data"
import { formatUsd } from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface SupplierPriceComparisonDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  suppliers: Supplier[]
  initialSupplierId?: string
  initialSearch?: string
}

const PAGE_SIZE = 10

function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleDateString("en-US", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

export function SupplierPriceComparisonDialog({
  open,
  onOpenChange,
  suppliers,
  initialSupplierId,
  initialSearch,
}: SupplierPriceComparisonDialogProps) {
  const { t } = useAppSettings()

  const [searchInput, setSearchInput] = React.useState("")
  const [appliedSearch, setAppliedSearch] = React.useState("")
  const [supplierFilter, setSupplierFilter] = React.useState<string>("all")
  const [onlyMultiSupplier, setOnlyMultiSupplier] = React.useState(false)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [result, setResult] =
    React.useState<SupplierPriceComparisonResponse | null>(null)

  React.useEffect(() => {
    if (!open) return
    const nextSearch = initialSearch ?? ""
    setSearchInput(nextSearch)
    setAppliedSearch(nextSearch)
    setSupplierFilter(initialSupplierId || "all")
    setOnlyMultiSupplier(false)
    setPage(1)
  }, [open, initialSupplierId, initialSearch])

  React.useEffect(() => {
    if (!open) return

    let cancelled = false
    setLoading(true)
    setError(null)

    supplierService
      .getPriceComparison({
        page,
        limit: PAGE_SIZE,
        search: appliedSearch.trim() || undefined,
        supplierId: supplierFilter === "all" ? undefined : supplierFilter,
        onlyMultiSupplier,
      })
      .then((res) => {
        if (cancelled) return
        setResult(res)
      })
      .catch((err) => {
        if (cancelled) return
        console.error("Failed to fetch price comparison:", err)
        setError(t.suppliers.comparisonLoadError)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [
    open,
    page,
    appliedSearch,
    supplierFilter,
    onlyMultiSupplier,
    t.suppliers.comparisonLoadError,
  ])

  const summary = result?.data.summary
  const items = result?.data.items ?? []
  const meta = result?.meta

  const selectedSupplierName =
    supplierFilter === "all"
      ? t.suppliers.allSuppliers
      : suppliers.find((s) => s.id === supplierFilter)?.companyName ??
        t.suppliers.allSuppliers

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Scale className="size-4.5 text-blue-600" />
            <span>{t.suppliers.comparisonTitle}</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t.suppliers.comparisonDesc}
          </DialogDescription>
        </DialogHeader>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.suppliers.trackedItems}
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {summary?.totalTrackedItems ?? 0}
            </p>
          </div>
          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.suppliers.comparableItems}
            </p>
            <p className="mt-1 text-lg font-bold text-blue-600 tabular-nums dark:text-blue-400">
              {summary?.totalComparableItems ?? 0}
            </p>
          </div>
          <div className="rounded-xl border bg-muted/25 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">
              {t.suppliers.avgSpread}
            </p>
            <p className="mt-1 text-lg font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
              {(summary?.avgSavingsPercent ?? 0).toFixed(1)}%
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5 rounded-xl border bg-muted/20 p-2.5">
          <div className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value)
                setAppliedSearch(e.target.value)
                setPage(1)
              }}
              placeholder={t.suppliers.searchItemsPlaceholder}
              className="h-8.5 bg-background pl-8.5 text-xs"
            />
          </div>

          <Select
            value={supplierFilter}
            onValueChange={(value) => {
              if (!value) return
              setSupplierFilter(value)
              setPage(1)
            }}
          >
            <SelectTrigger className="h-8.5 w-52 bg-background text-xs">
              <SelectValue>{selectedSupplierName}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.suppliers.allSuppliers}</SelectItem>
              {suppliers.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.companyName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-xs font-medium select-none">
            <Checkbox
              checked={onlyMultiSupplier}
              onCheckedChange={(checked) => {
                setOnlyMultiSupplier(Boolean(checked))
                setPage(1)
              }}
            />
            <span>{t.suppliers.onlyMultiSupplierLabel}</span>
          </label>
        </div>

        {error && (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        )}

        {/* Comparison Cards List */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-0.5">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border px-4 py-14 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Package className="size-5" />
              </div>
              <p className="text-sm font-semibold">
                {t.suppliers.noComparisonTitle}
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {t.suppliers.noComparisonDesc}
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.itemId}
                className="overflow-hidden rounded-xl border bg-card shadow-2xs"
              >
                {/* Item Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-4 py-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-foreground">
                        {item.itemName}
                      </span>
                      {item.upc && (
                        <Badge
                          variant="secondary"
                          className="h-5 font-mono text-[10px]"
                        >
                          {item.upc}
                        </Badge>
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        {item.categoryFullPath}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className="h-5.5 text-[11px] font-medium"
                    >
                      {item.supplierCount} {t.suppliers.suppliersCount}
                    </Badge>
                    {item.supplierCount >= 2 && item.priceSpread > 0 && (
                      <Badge
                        variant="outline"
                        className="h-5.5 gap-1 border-amber-500/30 bg-amber-500/10 text-[11px] font-medium text-amber-700 dark:text-amber-300"
                      >
                        <TrendingUp className="size-3" />
                        {formatUsd(item.priceSpread)} ({item.priceSpreadPercent.toFixed(1)}%{" "}
                        {t.suppliers.potentialSavings})
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Supplier Offers Table */}
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/15 hover:bg-muted/15">
                      <TableHead className="h-8 pl-4 text-[11px] font-semibold">
                        {t.suppliers.companyName}
                      </TableHead>
                      <TableHead className="h-8 text-right text-[11px] font-semibold">
                        {t.suppliers.lastPrice}
                      </TableHead>
                      <TableHead className="h-8 text-right text-[11px] font-semibold">
                        {t.suppliers.baseCost} ({item.baseUnit})
                      </TableHead>
                      <TableHead className="h-8 text-right text-[11px] font-semibold">
                        {t.suppliers.priceRange}
                      </TableHead>
                      <TableHead className="h-8 text-right text-[11px] font-semibold">
                        {t.suppliers.diffFromBest}
                      </TableHead>
                      <TableHead className="h-8 text-right text-[11px] font-semibold">
                        {t.suppliers.totalQty}
                      </TableHead>
                      <TableHead className="h-8 pr-4 text-right text-[11px] font-semibold">
                        {t.suppliers.lastOrder}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {item.offers.map((offer) => {
                      const isHighlighted =
                        supplierFilter !== "all" &&
                        offer.supplierId === supplierFilter
                      return (
                        <TableRow
                          key={offer.supplierId}
                          className={
                            isHighlighted
                              ? "bg-blue-500/5 hover:bg-blue-500/10"
                              : undefined
                          }
                        >
                          <TableCell className="py-2.5 pl-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-medium text-foreground">
                                {offer.supplierName}
                              </span>
                              {offer.isBestPrice && (
                                <Badge
                                  variant="outline"
                                  className="h-4.5 gap-0.5 border-emerald-500/30 bg-emerald-500/10 px-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                                >
                                  <Award className="size-2.5" />
                                  {t.suppliers.bestPrice}
                                </Badge>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="size-2.5" />
                                {offer.location}
                              </span>
                              {offer.orderCount > 0 && (
                                <span>
                                  • {offer.orderCount} {t.suppliers.ordersCount}
                                </span>
                              )}
                            </div>
                          </TableCell>

                          <TableCell className="py-2.5 text-right text-xs tabular-nums">
                            {formatUsd(offer.lastUnitCost)}
                            <span className="text-[10px] text-muted-foreground">
                              /{offer.lastUnitName}
                            </span>
                            {offer.conversionFactor > 1 && (
                              <div className="text-[10px] text-muted-foreground">
                                ×{offer.conversionFactor}
                              </div>
                            )}
                          </TableCell>

                          <TableCell className="py-2.5 text-right text-xs font-semibold tabular-nums">
                            <span
                              className={
                                offer.isBestPrice
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-foreground"
                              }
                            >
                              {formatUsd(offer.lastBaseUnitCost)}
                            </span>
                          </TableCell>

                          <TableCell className="py-2.5 text-right text-xs text-muted-foreground tabular-nums">
                            {offer.minBaseUnitCost === offer.maxBaseUnitCost
                              ? formatUsd(offer.minBaseUnitCost)
                              : `${formatUsd(offer.minBaseUnitCost)} – ${formatUsd(offer.maxBaseUnitCost)}`}
                          </TableCell>

                          <TableCell className="py-2.5 text-right text-xs tabular-nums">
                            {offer.isBestPrice ? (
                              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                —
                              </span>
                            ) : (
                              <span className="font-medium text-amber-600 dark:text-amber-400">
                                +{formatUsd(offer.diffFromBest)} (+
                                {offer.diffFromBestPercent.toFixed(1)}%)
                              </span>
                            )}
                          </TableCell>

                          <TableCell className="py-2.5 text-right text-xs tabular-nums">
                            {offer.totalBaseQty > 0
                              ? `${offer.totalBaseQty.toLocaleString()} ${item.baseUnit}`
                              : "—"}
                          </TableCell>

                          <TableCell className="py-2.5 pr-4 text-right text-[11px] text-muted-foreground tabular-nums">
                            <div>{formatDate(offer.lastReceivedAt)}</div>
                            {offer.lastPoNumber && (
                              <div className="font-mono text-[10px]">
                                {offer.lastPoNumber}
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            ))
          )}
        </div>

        {/* Pagination */}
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
      </DialogContent>
    </Dialog>
  )
}
