"use client"

import * as React from "react"
import {
  Check,
  ChevronRight,
  ChevronsRight,
  Download,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Trash2,
  User,
  Users,
  Wallet,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { customerService } from "@/src/shared/apis/services/customer.service"
import type { CustomerApiRecord } from "@/src/shared/apis/services/customer.service"
import { resolveImageUrl } from "@/src/shared/apis/services/upload.service"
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
import { CustomerDebtDialog } from "@/src/shared/features/customer/components/customer-debt-dialog"
import { CustomerPurchaseHistoryDialog } from "@/src/shared/features/customer/components/customer-purchase-history-dialog"
import {
  CustomerFormDialog,
  type CustomerFormValues,
} from "@/src/shared/features/customer/components/customer-form-dialog"
import {
  CUSTOMER_LOCATIONS,
  type Customer,
} from "@/src/shared/features/customer/data/customer-data"
import { formatUsd } from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

const PAGE_SIZE = 9

function mapCustomerRecord(record: CustomerApiRecord): Customer {
  const parsedDebt = Number(record.debtBalance ?? 0)
  return {
    id: record.id,
    personId: record.personId,
    name: record.name,
    phoneNumber: record.phoneNumber ?? "",
    address1: record.address1 ?? "",
    location: record.location,
    avatarUrl: record.avatarUrl ?? null,
    debtBalance: Number.isNaN(parsedDebt) ? 0 : Math.max(0, parsedDebt),
  }
}

interface VisibleColumns {
  personId: boolean
  phoneNumber: boolean
  address1: boolean
  avatar: boolean
}

export function CustomerView() {
  const { t } = useAppSettings()

  const [customers, setCustomers] = React.useState<Customer[]>([])
  const [customerTotal, setCustomerTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [searchInput, setSearchInput] = React.useState("")
  const [appliedSearch, setAppliedSearch] = React.useState("")
  const [locationFilter, setLocationFilter] = React.useState<string>("all")
  const [currentPage, setCurrentPage] = React.useState(1)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [historyCustomer, setHistoryCustomer] = React.useState<Customer | null>(null)
  const [visibleColumns, setVisibleColumns] = React.useState<VisibleColumns>({
    personId: true,
    phoneNumber: true,
    address1: true,
    avatar: true,
  });

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingCustomer, setEditingCustomer] = React.useState<Customer | null>(
    null
  )
  const [debtCustomer, setDebtCustomer] = React.useState<Customer | null>(null)
  const [previewCustomer, setPreviewCustomer] = React.useState<{
    name: string
    avatarUrl: string
    phoneNumber?: string
    location?: string
  } | null>(null)

  React.useEffect(() => {
    let isCurrentRequest = true

    const fetchCustomers = async () => {
      try {
        const response = await customerService.listCustomers({
          search: appliedSearch.trim() || undefined,
          location: locationFilter === "all" ? undefined : locationFilter,
          page: currentPage,
          limit: PAGE_SIZE,
        })

        if (isCurrentRequest) {
          setCustomers(response.data.map(mapCustomerRecord))
          setCustomerTotal(response.meta.total)
          const nextTotalPages = Math.max(1, response.meta.totalPages)
          setTotalPages(nextTotalPages)
          if (currentPage > nextTotalPages) {
            setCurrentPage(nextTotalPages)
          }
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching customers:", error)
        }
      }
    }

    void fetchCustomers()

    return () => {
      isCurrentRequest = false
    }
  }, [appliedSearch, currentPage, locationFilter, refreshKey])

  const safePage = Math.min(currentPage, totalPages)

  const pageNumbers = React.useMemo(() => {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }, [totalPages])

  const allOnPageSelected =
    customers.length > 0 &&
    customers.every((customer) => selectedIds.includes(customer.id))

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setAppliedSearch(searchInput)
    setCurrentPage(1)
  }

  const handleToggleAllOnPage = (checked: boolean) => {
    if (checked) {
      const pageIds = customers.map((c) => c.id)
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])))
    } else {
      const pageIdSet = new Set(customers.map((c) => c.id))
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)))
    }
  }

  const handleToggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((item) => item !== id)
    )
  }

  const handleOpenCreate = () => {
    setEditingCustomer(null)
    setDialogOpen(true)
  }

  const handleOpenEdit = (customer: Customer) => {
    setEditingCustomer(customer)
    setDialogOpen(true)
  }

  const handleSaveCustomer = async (values: CustomerFormValues) => {
    if (editingCustomer) {
      await customerService.updateCustomer(editingCustomer.id, values)
    } else {
      await customerService.createCustomer(values)
      setCurrentPage(1)
    }
    setRefreshKey((prev) => prev + 1)
  }

  const handleDeleteCustomer = async (id: string) => {
    try {
      await customerService.deleteCustomer(id)
      setSelectedIds((prev) => prev.filter((item) => item !== id))
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      console.error("Error deleting customer:", error)
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return

    try {
      await customerService.bulkDeleteCustomers(selectedIds)
      setSelectedIds([])
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      console.error("Error deleting selected customers:", error)
    }
  }

  const handleExportCsv = () => {
    const header = ["Person ID", "Name", "Phone Number", "Address 1", "Location"]
    const rows = customers.map((c) => [
      String(c.personId),
      `"${c.name.replace(/"/g, '""')}"`,
      `"${c.phoneNumber.replace(/"/g, '""')}"`,
      `"${c.address1.replace(/"/g, '""')}"`,
      `"${c.location.replace(/"/g, '""')}"`,
    ])
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "customers.csv"
    link.click()
    URL.revokeObjectURL(url)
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
              placeholder={t.customers.searchPlaceholder}
              className="h-9 bg-muted/40 pl-9 focus-visible:bg-background"
            />
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.customers.locationLabel}:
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
                    ? t.customers.allLocations
                    : locationFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.customers.allLocations}</SelectItem>
                {CUSTOMER_LOCATIONS.map((loc) => (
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
            <span>{t.customers.search}</span>
          </Button>
        </form>

        <div className="flex items-center gap-2 self-end lg:self-auto">
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="h-9 gap-1.5 bg-blue-600 px-4 text-white shadow-xs hover:bg-blue-700"
          >
            <Plus className="size-4" />
            <span>{t.customers.newCustomer}</span>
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
                <span>{t.customers.exportCsv}</span>
              </DropdownMenuItem>
              {selectedIds.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={handleDeleteSelected}
                  >
                    <Trash2 className="size-4" />
                    <span>{t.customers.deleteSelected}</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Bulk Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/20 bg-blue-500/5 px-4 py-2.5 text-sm">
          <span className="font-medium text-blue-700 dark:text-blue-300">
            {selectedIds.length} {t.customers.selectedCount}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
            >
              {t.customers.clearSelection}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteSelected}
            >
              <Trash2 className="size-3.5" />
              {t.customers.deleteSelected}
            </Button>
          </div>
        </div>
      )}

      {/* Main Customers Table Card */}
      <Card className="gap-0 overflow-hidden py-0 shadow-xs">
        <CardHeader className="flex flex-col gap-3 border-b bg-card px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {t.nav.customers}
            </h2>
            <Badge className="h-5.5 rounded-full bg-blue-600 px-2.5 text-xs font-semibold text-white tabular-nums">
              {customerTotal}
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
                <span>{t.customers.last}</span>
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
                    aria-label={t.customers.columns}
                  />
                }
              >
                <Settings className="size-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t.customers.columns}</DropdownMenuLabel>
                  <DropdownMenuItem
                    onClick={() => toggleColumn("personId")}
                    className="justify-between"
                  >
                    <span>{t.customers.personId}</span>
                    {visibleColumns.personId && (
                      <Check className="size-3.5 text-blue-600" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => toggleColumn("phoneNumber")}
                    className="justify-between"
                  >
                    <span>{t.customers.phoneNumber}</span>
                    {visibleColumns.phoneNumber && (
                      <Check className="size-3.5 text-blue-600" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => toggleColumn("address1")}
                    className="justify-between"
                  >
                    <span>{t.customers.address1}</span>
                    {visibleColumns.address1 && (
                      <Check className="size-3.5 text-blue-600" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => toggleColumn("avatar")}
                    className="justify-between"
                  >
                    <span>{t.customers.avatar}</span>
                    {visibleColumns.avatar && (
                      <Check className="size-3.5 text-blue-600" />
                    )}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {customers.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Users className="size-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                {t.customers.emptyTitle}
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {t.customers.emptyDesc}
              </p>
              <Button
                size="sm"
                onClick={handleOpenCreate}
                className="mt-2 bg-blue-600 text-white hover:bg-blue-700"
              >
                <Plus className="size-4" />
                {t.customers.newCustomer}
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
                      aria-label="Select all customers on this page"
                    />
                  </TableHead>
                  <TableHead className="w-32 text-xs font-semibold text-muted-foreground">
                    {t.customers.actions}
                  </TableHead>
                  {visibleColumns.personId && (
                    <TableHead className="w-32 text-xs font-semibold text-muted-foreground">
                      {t.customers.personId}
                    </TableHead>
                  )}
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.customers.name}
                  </TableHead>
                  {visibleColumns.phoneNumber && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.customers.phoneNumber}
                    </TableHead>
                  )}
                  {visibleColumns.address1 && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.customers.address1}
                    </TableHead>
                  )}
                  <TableHead className="text-right text-xs font-semibold text-muted-foreground">
                    ជំពាក់ / Debt
                  </TableHead>
                  {visibleColumns.avatar && (
                    <TableHead className="w-16 pr-5 text-right" />
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {customers.map((customer) => {
                  const isSelected = selectedIds.includes(customer.id)
                  return (
                    <TableRow
                      key={customer.id}
                      data-state={isSelected ? "selected" : undefined}
                      onClick={(event) => {
                        const target = event.target as HTMLElement | null
                        if (
                          target?.closest(
                            "button, a, input, [role='checkbox'], [role='menuitem']"
                          )
                        ) {
                          return
                        }
                        setHistoryCustomer(customer)
                      }}
                      className="h-14 cursor-pointer"
                    >
                      <TableCell className="pl-5">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) =>
                            handleToggleRow(customer.id, Boolean(checked))
                          }
                          aria-label={`Select ${customer.name}`}
                        />
                      </TableCell>

                      <TableCell>
                        <div className="inline-flex items-center overflow-hidden rounded-lg border bg-background shadow-2xs">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(customer)}
                            className="h-7 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                          >
                            {t.customers.edit}
                          </button>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <button
                                  type="button"
                                  className="flex h-7 w-7 items-center justify-center border-l text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                  aria-label={`More actions for ${customer.name}`}
                                />
                              }
                            >
                              <MoreHorizontal className="size-3.5" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-44">
                              <DropdownMenuItem
                                onClick={() => setHistoryCustomer(customer)}
                              >
                                <ShoppingBag className="size-3.5" />
                                <span>{t.customers.purchaseHistory}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleOpenEdit(customer)}
                              >
                                <Pencil className="size-3.5" />
                                <span>{t.customers.edit}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => setDebtCustomer(customer)}
                              >
                                <Wallet className="size-3.5" />
                                <span>បំណុល / Debt</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() =>
                                  handleDeleteCustomer(customer.id)
                                }
                              >
                                <Trash2 className="size-3.5" />
                                <span>{t.customers.delete}</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>

                      {visibleColumns.personId && (
                        <TableCell className="font-medium text-foreground tabular-nums">
                          {customer.personId}
                        </TableCell>
                      )}

                      <TableCell>
                        <button
                          type="button"
                          onClick={() => setHistoryCustomer(customer)}
                          className="font-medium text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
                          title={t.customers.purchaseHistory}
                        >
                          {customer.name}
                        </button>
                      </TableCell>

                      {visibleColumns.phoneNumber && (
                        <TableCell className="tabular-nums">
                          {customer.phoneNumber ? (
                            <a
                              href={`tel:${customer.phoneNumber}`}
                              className="text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
                            >
                              {customer.phoneNumber}
                            </a>
                          ) : (
                            <span className="text-muted-foreground/40">—</span>
                          )}
                        </TableCell>
                      )}

                      {visibleColumns.address1 && (
                        <TableCell className="text-muted-foreground">
                          {customer.address1 || (
                            <span className="text-muted-foreground/40">—</span>
                          )}
                        </TableCell>
                      )}

                      <TableCell className="text-right">
                        <button
                          type="button"
                          onClick={() => setDebtCustomer(customer)}
                          className="inline-flex items-center gap-1 rounded-full transition-opacity hover:opacity-80"
                          title="Manage customer debt & repayments"
                        >
                          {(customer.debtBalance ?? 0) > 0 ? (
                            <Badge
                              variant="outline"
                              className="border-rose-500/30 bg-rose-500/10 font-semibold text-rose-700 tabular-nums dark:text-rose-300"
                            >
                              {formatUsd(customer.debtBalance ?? 0)}
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-emerald-500/25 bg-emerald-500/10 text-emerald-700 tabular-nums dark:text-emerald-300"
                            >
                              $0.00
                            </Badge>
                          )}
                        </button>
                      </TableCell>

                      {visibleColumns.avatar && (
                        <TableCell className="pr-5 text-right">
                          <div className="flex justify-end">
                            {(() => {
                              const resolvedAvatarUrl = resolveImageUrl(
                                customer.avatarUrl
                              )
                              if (resolvedAvatarUrl) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewCustomer({
                                        name: customer.name,
                                        avatarUrl: resolvedAvatarUrl,
                                        phoneNumber: customer.phoneNumber,
                                        location: customer.location,
                                      })
                                    }
                                    aria-label={`Preview avatar for ${customer.name}`}
                                    className="group cursor-zoom-in rounded-full transition-all hover:ring-2 hover:ring-blue-500/40 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
                                  >
                                    <Avatar className="size-9 ring-1 ring-border transition-transform duration-150 group-hover:scale-105">
                                      <AvatarImage
                                        src={resolvedAvatarUrl}
                                        alt={customer.name}
                                        className="object-cover"
                                      />
                                      <AvatarFallback className="bg-muted text-muted-foreground">
                                        <User className="size-4.5" />
                                      </AvatarFallback>
                                    </Avatar>
                                  </button>
                                )
                              }
                              return (
                                <Avatar className="size-9 ring-1 ring-border">
                                  <AvatarFallback className="bg-muted text-muted-foreground">
                                    <User className="size-4.5" />
                                  </AvatarFallback>
                                </Avatar>
                              )
                            })()}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CustomerFormDialog
        key={`${editingCustomer?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingCustomer={editingCustomer}
        onSubmit={handleSaveCustomer}
      />

      <CustomerDebtDialog
        key={`${debtCustomer?.id ?? "none"}-${Boolean(debtCustomer) ? "open" : "closed"}`}
        customer={debtCustomer}
        open={Boolean(debtCustomer)}
        onOpenChange={(open) => {
          if (!open) setDebtCustomer(null)
        }}
        onDebtUpdated={(customerId, nextDebtBalance) => {
          setCustomers((prev) =>
            prev.map((c) =>
              c.id === customerId ? { ...c, debtBalance: nextDebtBalance } : c
            )
          )
          setDebtCustomer((prev) =>
            prev && prev.id === customerId
              ? { ...prev, debtBalance: nextDebtBalance }
              : prev
          )
        }}
      />

      <CustomerPurchaseHistoryDialog
        customer={historyCustomer}
        open={Boolean(historyCustomer)}
        onOpenChange={(open) => {
          if (!open) setHistoryCustomer(null)
        }}
        onEditCustomer={(c) => handleOpenEdit(c)}
        onOpenDebt={(c) => setDebtCustomer(c)}
      />

      <Dialog
        open={Boolean(previewCustomer)}
        onOpenChange={(open) => {
          if (!open) setPreviewCustomer(null)
        }}
      >
        <DialogContent className="sm:max-w-lg">
          {previewCustomer && (
            <>
              <DialogHeader>
                <DialogTitle className="pr-6">
                  {previewCustomer.name}
                </DialogTitle>
                {(previewCustomer.phoneNumber || previewCustomer.location) && (
                  <DialogDescription>
                    {[previewCustomer.phoneNumber, previewCustomer.location]
                      .filter(Boolean)
                      .join(" · ")}
                  </DialogDescription>
                )}
              </DialogHeader>
              <div className="flex items-center justify-center overflow-hidden rounded-lg border bg-muted/30 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewCustomer.avatarUrl}
                  alt={previewCustomer.name}
                  className="max-h-[70vh] w-auto max-w-full rounded-md object-contain"
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default CustomerView
