"use client"

import * as React from "react"
import {
  Building2,
  Check,
  ChevronRight,
  ChevronsRight,
  Download,
  History,
  MoreHorizontal,
  Pencil,
  Plus,
  Scale,
  Search,
  Settings,
  Trash2,
  Truck,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { supplierService } from "@/src/shared/apis/services/supplier.service"
import type { SupplierApiRecord } from "@/src/shared/apis/services/supplier.service"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
  SupplierFormDialog,
  type SupplierFormValues,
} from "@/src/shared/features/suppliers/components/supplier-form-dialog"
import { SupplierHistoryDialog } from "@/src/shared/features/suppliers/components/supplier-history-dialog"
import { SupplierPriceComparisonDialog } from "@/src/shared/features/suppliers/components/supplier-price-comparison-dialog"
import {
  SUPPLIER_LOCATIONS,
  type Supplier,
} from "@/src/shared/features/suppliers/data/supplier-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

const PAGE_SIZE = 8

function mapSupplierRecord(record: SupplierApiRecord): Supplier {
  const parsedBalance = Number(record.balance ?? 0)
  return {
    id: record.id,
    personId: record.personId,
    companyName: record.companyName,
    contactName: record.contactName ?? "",
    email: record.email ?? "",
    phoneNumber: record.phoneNumber ?? "",
    accountNumber: record.accountNumber ?? "",
    location: record.location,
    address: record.address ?? "",
    balance: Number.isNaN(parsedBalance) ? 0 : parsedBalance,
  }
}

interface VisibleColumns {
  personId: boolean
  contactName: boolean
  email: boolean
  phoneNumber: boolean
  accountNumber: boolean
  balance: boolean
}

export function SupplierView() {
  const { t } = useAppSettings()

  const [suppliers, setSuppliers] = React.useState<Supplier[]>([])
  const [supplierTotal, setSupplierTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [hasRequestError, setHasRequestError] = React.useState(false)
  const [searchInput, setSearchInput] = React.useState("")
  const [appliedSearch, setAppliedSearch] = React.useState("")
  const [locationFilter, setLocationFilter] = React.useState<string>("all")
  const [currentPage, setCurrentPage] = React.useState(1)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [visibleColumns, setVisibleColumns] = React.useState<VisibleColumns>({
    personId: true,
    contactName: true,
    email: true,
    phoneNumber: true,
    accountNumber: false,
    balance: true,
  })

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingSupplier, setEditingSupplier] =
    React.useState<Supplier | null>(null)
  const [historySupplier, setHistorySupplier] = React.useState<Supplier | null>(
    null
  )
  const [compareOpen, setCompareOpen] = React.useState(false)
  const [compareSupplierId, setCompareSupplierId] = React.useState<
    string | undefined
  >(undefined)
  const [compareItemSearch, setCompareItemSearch] = React.useState<
    string | undefined
  >(undefined)
  const [allSuppliers, setAllSuppliers] = React.useState<Supplier[]>([])

  React.useEffect(() => {
    let active = true
    supplierService
      .getSuppliers({ page: 1, limit: 100 })
      .then((res) => {
        if (active) setAllSuppliers(res.data.map(mapSupplierRecord))
      })
      .catch(() => {
        // Ignore; falls back to current page suppliers
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  const handleOpenCompare = (opts?: {
    supplierId?: string
    itemSearch?: string
  }) => {
    setCompareSupplierId(opts?.supplierId)
    setCompareItemSearch(opts?.itemSearch)
    setCompareOpen(true)
  }

  React.useEffect(() => {
    let isCurrentRequest = true

    const fetchSuppliers = async () => {
      try {
        const response = await supplierService.getSuppliers({
          search: appliedSearch.trim() || undefined,
          location: locationFilter === "all" ? undefined : locationFilter,
          page: currentPage,
          limit: PAGE_SIZE,
        })

        if (isCurrentRequest) {
          setSuppliers(response.data.map(mapSupplierRecord))
          setSupplierTotal(response.meta.total)
          const nextTotalPages = Math.max(1, response.meta.totalPages)
          setTotalPages(nextTotalPages)
          setHasRequestError(false)
          if (currentPage > nextTotalPages) {
            setCurrentPage(nextTotalPages)
          }
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching suppliers:", error)
          setHasRequestError(true)
        }
      }
    }

    void fetchSuppliers()

    return () => {
      isCurrentRequest = false
    }
  }, [appliedSearch, currentPage, locationFilter, refreshKey])

  const safePage = Math.min(currentPage, totalPages)

  const pageNumbers = React.useMemo(
    () => Array.from({ length: totalPages }, (_, index) => index + 1),
    [totalPages]
  )

  const allOnPageSelected =
    suppliers.length > 0 &&
    suppliers.every((supplier) => selectedIds.includes(supplier.id))

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setAppliedSearch(searchInput)
    setCurrentPage(1)
  }

  const handleToggleAllOnPage = (checked: boolean) => {
    if (checked) {
      const pageIds = suppliers.map((s) => s.id)
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])))
    } else {
      const pageIdSet = new Set(suppliers.map((s) => s.id))
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)))
    }
  }

  const handleToggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((item) => item !== id)
    )
  }

  const handleOpenCreate = () => {
    setEditingSupplier(null)
    setDialogOpen(true)
  }

  const handleOpenEdit = (supplier: Supplier) => {
    setEditingSupplier(supplier)
    setDialogOpen(true)
  }

  const handleSaveSupplier = async (values: SupplierFormValues) => {
    if (editingSupplier) {
      await supplierService.updateSupplier(editingSupplier.id, values)
    } else {
      await supplierService.createSupplier(values)
      setCurrentPage(1)
    }
    setHasRequestError(false)
    setRefreshKey((prev) => prev + 1)
  }

  const handleDeleteSupplier = async (id: string) => {
    try {
      await supplierService.deleteSupplier(id)
      setSelectedIds((prev) => prev.filter((item) => item !== id))
      setHasRequestError(false)
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      console.error("Error deleting supplier:", error)
      setHasRequestError(true)
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return

    try {
      await supplierService.bulkDeleteSuppliers(selectedIds)
      setSelectedIds([])
      setHasRequestError(false)
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      console.error("Error deleting selected suppliers:", error)
      setHasRequestError(true)
    }
  }

  const handleExportCsv = async () => {
    try {
      const exportSuppliers: Supplier[] = []
      for (let page = 1; page <= totalPages; page += 1) {
        const response = await supplierService.getSuppliers({
          search: appliedSearch.trim() || undefined,
          location: locationFilter === "all" ? undefined : locationFilter,
          page,
          limit: PAGE_SIZE,
        })
        exportSuppliers.push(...response.data.map(mapSupplierRecord))
      }

      const header = [
        "Person ID",
        "Company Name",
        "Contact Name",
        "Email",
        "Phone Number",
        "Account #",
        "Location",
        "Balance",
      ]
      const rows = exportSuppliers.map((s) => [
        String(s.personId),
        `"${s.companyName.replace(/"/g, '""')}"`,
        `"${s.contactName.replace(/"/g, '""')}"`,
        `"${s.email.replace(/"/g, '""')}"`,
        `"${s.phoneNumber.replace(/"/g, '""')}"`,
        `"${s.accountNumber.replace(/"/g, '""')}"`,
        `"${s.location.replace(/"/g, '""')}"`,
        s.balance.toFixed(2),
      ])
      const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n")
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = "suppliers.csv"
      link.click()
      URL.revokeObjectURL(url)
      setHasRequestError(false)
    } catch (error) {
      console.error("Error exporting suppliers:", error)
      setHasRequestError(true)
    }
  }

  const toggleColumn = (key: keyof VisibleColumns) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-3.5 shadow-2xs lg:flex-row lg:items-end lg:justify-between">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-wrap items-end gap-2.5"
        >
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value)
                setAppliedSearch(e.target.value)
                setCurrentPage(1)
              }}
              placeholder={t.suppliers.searchPlaceholder}
              className="h-9 bg-muted/40 pl-9 focus-visible:bg-background"
            />
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.suppliers.locationLabel}:
            </span>
            <Select
              value={locationFilter}
              onValueChange={(value) => {
                if (!value) return
                setLocationFilter(value)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-40 bg-background">
                <SelectValue>
                  {locationFilter === "all"
                    ? t.suppliers.allLocations
                    : locationFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.suppliers.allLocations}</SelectItem>
                {SUPPLIER_LOCATIONS.map((loc) => (
                  <SelectItem key={loc} value={loc}>
                    {loc}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            className="h-9 gap-1.5 bg-blue-600 px-4 text-white hover:bg-blue-700"
          >
            <Search className="size-4" />
            <span>{t.suppliers.search}</span>
          </Button>
        </form>

        <div className="flex items-center gap-2 self-end lg:self-auto">
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenCompare()}
            className="h-9 gap-1.5 px-3.5 shadow-2xs"
          >
            <Scale className="size-4 text-blue-600" />
            <span>{t.suppliers.comparePrices}</span>
          </Button>

          <Button
            type="button"
            onClick={handleOpenCreate}
            className="h-9 gap-1.5 bg-blue-600 px-4 text-white shadow-xs hover:bg-blue-700"
          >
            <Plus className="size-4" />
            <span>{t.suppliers.newSupplier}</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  className="size-9 rounded-lg"
                  aria-label="More options"
                />
              }
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={handleExportCsv}>
                <Download className="size-4" />
                <span>{t.suppliers.exportCsv}</span>
              </DropdownMenuItem>
              {selectedIds.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={handleDeleteSelected}
                  >
                    <Trash2 className="size-4" />
                    <span>{t.suppliers.deleteSelected}</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {hasRequestError && (
        <p role="alert" className="text-sm text-destructive">
          {t.suppliers.requestError}
        </p>
      )}

      {/* Bulk Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/20 bg-blue-500/5 px-4 py-2.5 text-sm">
          <span className="font-medium text-blue-700 dark:text-blue-300">
            {selectedIds.length} {t.suppliers.selectedCount}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
            >
              {t.suppliers.clearSelection}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteSelected}
            >
              <Trash2 className="size-3.5" />
              {t.suppliers.deleteSelected}
            </Button>
          </div>
        </div>
      )}

      {/* Main Suppliers Table Card */}
      <Card className="gap-0 overflow-hidden py-0 shadow-xs">
        <CardHeader className="flex flex-col gap-3 border-b bg-card px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {t.nav.suppliers}
            </h2>
            <Badge className="h-5.5 rounded-full bg-blue-600 px-2.5 text-xs font-semibold text-white tabular-nums">
              {supplierTotal}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center overflow-hidden rounded-lg border bg-background">
              {pageNumbers.map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`flex h-8 min-w-8 items-center justify-center px-2.5 text-xs font-medium tabular-nums transition-colors ${
                    safePage === page
                      ? "bg-blue-600 text-white"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                }
                className="flex h-8 min-w-8 items-center justify-center border-l px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight className="size-3.5" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage(totalPages)}
                className="flex h-8 items-center gap-1 border-l px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
              >
                <span>{t.suppliers.last}</span>
                <ChevronsRight className="size-3.5" />
              </button>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg"
                    aria-label={t.suppliers.columns}
                  />
                }
              >
                <Settings className="size-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t.suppliers.columns}</DropdownMenuLabel>
                  {(
                    [
                      { key: "personId", label: t.suppliers.personId },
                      { key: "contactName", label: t.suppliers.contactName },
                      { key: "email", label: t.suppliers.email },
                      { key: "phoneNumber", label: t.suppliers.phoneNumber },
                      {
                        key: "accountNumber",
                        label: t.suppliers.accountNumber,
                      },
                      { key: "balance", label: t.suppliers.balance },
                    ] as const
                  ).map((col) => (
                    <DropdownMenuItem
                      key={col.key}
                      onClick={() => toggleColumn(col.key)}
                      className="justify-between"
                    >
                      <span>{col.label}</span>
                      {visibleColumns[col.key] && (
                        <Check className="size-3.5 text-blue-600" />
                      )}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {suppliers.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Truck className="size-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                {t.suppliers.emptyTitle}
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {t.suppliers.emptyDesc}
              </p>
              <Button
                size="sm"
                onClick={handleOpenCreate}
                className="mt-2 bg-blue-600 text-white hover:bg-blue-700"
              >
                <Plus className="size-4" />
                {t.suppliers.newSupplier}
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  <TableHead className="w-12 pl-5">
                    <Checkbox
                      checked={allOnPageSelected}
                      onCheckedChange={(checked) =>
                        handleToggleAllOnPage(Boolean(checked))
                      }
                      aria-label="Select all suppliers on this page"
                    />
                  </TableHead>
                  <TableHead className="w-32 text-xs font-semibold text-muted-foreground">
                    {t.suppliers.actions}
                  </TableHead>
                  {visibleColumns.personId && (
                    <TableHead className="w-28 text-xs font-semibold text-muted-foreground">
                      {t.suppliers.personId}
                    </TableHead>
                  )}
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.suppliers.companyName}
                  </TableHead>
                  {visibleColumns.contactName && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.suppliers.contactName}
                    </TableHead>
                  )}
                  {visibleColumns.email && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.suppliers.email}
                    </TableHead>
                  )}
                  {visibleColumns.phoneNumber && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.suppliers.phoneNumber}
                    </TableHead>
                  )}
                  {visibleColumns.accountNumber && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.suppliers.accountNumber}
                    </TableHead>
                  )}
                  {visibleColumns.balance && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.suppliers.balance}
                    </TableHead>
                  )}
                  <TableHead className="w-16 pr-5 text-right" />
                </TableRow>
              </TableHeader>

              <TableBody>
                {suppliers.map((supplier) => {
                  const isSelected = selectedIds.includes(supplier.id)
                  return (
                    <TableRow
                      key={supplier.id}
                      data-state={isSelected ? "selected" : undefined}
                      className="h-14"
                    >
                      <TableCell className="pl-5">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) =>
                            handleToggleRow(supplier.id, Boolean(checked))
                          }
                          aria-label={`Select ${supplier.companyName}`}
                        />
                      </TableCell>

                      <TableCell>
                        <div className="inline-flex items-center overflow-hidden rounded-lg border bg-background shadow-2xs">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(supplier)}
                            className="h-7 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                          >
                            {t.suppliers.edit}
                          </button>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <button
                                  type="button"
                                  className="flex h-7 w-7 items-center justify-center border-l text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                  aria-label={`More actions for ${supplier.companyName}`}
                                />
                              }
                            >
                              <MoreHorizontal className="size-3.5" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-44">
                              <DropdownMenuItem
                                onClick={() => setHistorySupplier(supplier)}
                              >
                                <History className="size-3.5" />
                                <span>{t.suppliers.historyAction}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() =>
                                  handleOpenCompare({ supplierId: supplier.id })
                                }
                              >
                                <Scale className="size-3.5" />
                                <span>{t.suppliers.comparePrices}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleOpenEdit(supplier)}
                              >
                                <Pencil className="size-3.5" />
                                <span>{t.suppliers.edit}</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() =>
                                  handleDeleteSupplier(supplier.id)
                                }
                              >
                                <Trash2 className="size-3.5" />
                                <span>{t.suppliers.delete}</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>

                      {visibleColumns.personId && (
                        <TableCell className="font-medium text-foreground tabular-nums">
                          {supplier.personId}
                        </TableCell>
                      )}

                      <TableCell>
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={() => setHistorySupplier(supplier)}
                            title={t.suppliers.historyAction}
                            className="w-fit text-left font-medium text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
                          >
                            {supplier.companyName}
                          </button>
                          <span className="text-[11px] text-muted-foreground">
                            {supplier.location}
                          </span>
                        </div>
                      </TableCell>

                      {visibleColumns.contactName && (
                        <TableCell className="text-foreground">
                          {supplier.contactName || (
                            <span className="text-muted-foreground/40">—</span>
                          )}
                        </TableCell>
                      )}

                      {visibleColumns.email && (
                        <TableCell>
                          {supplier.email ? (
                            <a
                              href={`mailto:${supplier.email}`}
                              className="text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
                            >
                              {supplier.email}
                            </a>
                          ) : (
                            <span className="text-muted-foreground/40">—</span>
                          )}
                        </TableCell>
                      )}

                      {visibleColumns.phoneNumber && (
                        <TableCell className="tabular-nums">
                          {supplier.phoneNumber ? (
                            <a
                              href={`tel:${supplier.phoneNumber}`}
                              className="text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
                            >
                              {supplier.phoneNumber}
                            </a>
                          ) : (
                            <span className="text-muted-foreground/40">—</span>
                          )}
                        </TableCell>
                      )}

                      {visibleColumns.accountNumber && (
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {supplier.accountNumber || (
                            <span className="font-sans text-muted-foreground/40">
                              —
                            </span>
                          )}
                        </TableCell>
                      )}

                      {visibleColumns.balance && (
                        <TableCell className="tabular-nums">
                          {supplier.balance > 0 ? (
                            <Badge
                              variant="secondary"
                              className="h-5 rounded-full bg-amber-500/15 px-2 text-xs font-medium text-amber-700 dark:text-amber-300"
                            >
                              ${supplier.balance.toFixed(2)}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              $0.00
                            </span>
                          )}
                        </TableCell>
                      )}

                      <TableCell className="pr-5 text-right">
                        <div className="flex justify-end">
                          <div className="flex size-9 items-center justify-center rounded-lg border bg-muted/40 text-muted-foreground">
                            <Building2 className="size-4" />
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <SupplierFormDialog
        key={`${editingSupplier?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingSupplier={editingSupplier}
        onSubmit={handleSaveSupplier}
      />

      <SupplierHistoryDialog
        supplier={historySupplier}
        open={Boolean(historySupplier)}
        onOpenChange={(open) => {
          if (!open) setHistorySupplier(null)
        }}
        onEditSupplier={(s) => handleOpenEdit(s)}
        onComparePrices={(opts) => handleOpenCompare(opts)}
      />

      <SupplierPriceComparisonDialog
        open={compareOpen}
        onOpenChange={setCompareOpen}
        suppliers={allSuppliers.length > 0 ? allSuppliers : suppliers}
        initialSupplierId={compareSupplierId}
        initialSearch={compareItemSearch}
      />
    </div>
  )
}

export default SupplierView
