"use client"

import * as React from "react"
import {
  Check,
  ChevronRight,
  ChevronsRight,
  Download,
  IdCard,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
} from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
  employeeService,
  type EmployeeApiRecord,
} from "@/src/shared/apis/services/employee.service"
import { resolveImageUrl } from "@/src/shared/apis/services/upload.service"
import {
  EmployeeFormDialog,
  type EmployeeFormValues,
} from "@/src/shared/features/employees/components/employee-form-dialog"
import {
  getInitials,
  type Employee,
  type EmployeeRole,
} from "@/src/shared/features/employees/data/employee-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { getApiErrorMessage } from "@/src/shared/utils/api-error"

const PAGE_SIZE = 8

function mapEmployeeRecord(record: EmployeeApiRecord): Employee {
  return {
    id: record.id,
    personId: record.personId,
    name: record.name,
    username: record.username,
    email: record.email ?? "",
    phoneNumber: record.phoneNumber ?? "",
    role: record.role,
    location: record.location,
    avatarUrl: record.avatarUrl ?? null,
    active: record.active,
    permissions: record.permissions ?? [],
  }
}

interface VisibleColumns {
  personId: boolean
  email: boolean
  phoneNumber: boolean
  role: boolean
  status: boolean
  avatar: boolean
}

const ROLE_BADGE_STYLE: Record<EmployeeRole, string> = {
  admin:
    "bg-blue-500/10 text-blue-700 ring-1 ring-blue-500/20 dark:text-blue-300",
  manager:
    "bg-violet-500/10 text-violet-700 ring-1 ring-violet-500/20 dark:text-violet-300",
  cashier:
    "bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/20 dark:text-emerald-300",
  inventory:
    "bg-amber-500/10 text-amber-700 ring-1 ring-amber-500/20 dark:text-amber-300",
}

export function EmployeeView() {
  const { t } = useAppSettings()

  const [employees, setEmployees] = React.useState<Employee[]>([])
  const [employeeTotal, setEmployeeTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)
  const [isLoading, setIsLoading] = React.useState(true)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [searchInput, setSearchInput] = React.useState("")
  const [appliedSearch, setAppliedSearch] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState<string>("all")
  const [currentPage, setCurrentPage] = React.useState(1)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [visibleColumns, setVisibleColumns] = React.useState<VisibleColumns>({
    personId: true,
    email: true,
    phoneNumber: true,
    role: true,
    status: true,
    avatar: true,
  })

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingEmployee, setEditingEmployee] =
    React.useState<Employee | null>(null)

  const roleLabels: Record<EmployeeRole, string> = {
    admin: t.employees.roleAdmin,
    manager: t.employees.roleManager,
    cashier: t.employees.roleCashier,
    inventory: t.employees.roleInventory,
  }

  React.useEffect(() => {
    let isCurrentRequest = true

    const fetchEmployees = async () => {
      setIsLoading(true)
      try {
        const response = await employeeService.listEmployees({
          search: appliedSearch.trim() || undefined,
          role: roleFilter === "all" ? undefined : (roleFilter as EmployeeRole),
          page: currentPage,
          limit: PAGE_SIZE,
        })

        if (isCurrentRequest) {
          setEmployees(response.data.map(mapEmployeeRecord))
          setEmployeeTotal(response.meta.total)
          const nextTotalPages = Math.max(1, response.meta.totalPages)
          setTotalPages(nextTotalPages)
          if (currentPage > nextTotalPages) {
            setCurrentPage(nextTotalPages)
          }
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching employees:", error)
          toast.add({
            type: "error",
            title: t.employees.requestError,
            description: getApiErrorMessage(error),
          })
        }
      } finally {
        if (isCurrentRequest) {
          setIsLoading(false)
        }
      }
    }

    void fetchEmployees()

    return () => {
      isCurrentRequest = false
    }
  }, [appliedSearch, currentPage, roleFilter, refreshKey, t.employees.requestError])

  const safePage = Math.min(currentPage, totalPages)

  const pageNumbers = React.useMemo(
    () => Array.from({ length: totalPages }, (_, index) => index + 1),
    [totalPages]
  )

  const allOnPageSelected =
    employees.length > 0 &&
    employees.every((emp) => selectedIds.includes(emp.id))

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setAppliedSearch(searchInput)
    setCurrentPage(1)
  }

  const handleToggleAllOnPage = (checked: boolean) => {
    if (checked) {
      const pageIds = employees.map((emp) => emp.id)
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])))
    } else {
      const pageIdSet = new Set(employees.map((emp) => emp.id))
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)))
    }
  }

  const handleToggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((existing) => existing !== id)
    )
  }

  const handleOpenCreate = () => {
    setEditingEmployee(null)
    setDialogOpen(true)
  }

  const handleOpenEdit = (employee: Employee) => {
    setEditingEmployee(employee)
    setDialogOpen(true)
  }

  const handleSaveEmployee = async (values: EmployeeFormValues) => {
    if (editingEmployee) {
      await employeeService.updateEmployee(editingEmployee.id, {
        name: values.name,
        username: values.username,
        email: values.email || null,
        phoneNumber: values.phoneNumber || null,
        ...(values.password ? { password: values.password } : {}),
        role: values.role,
        location: values.location,
        avatarUrl: values.avatarUrl || null,
        active: values.active,
        permissions: values.permissions,
      })
    } else {
      await employeeService.createEmployee({
        name: values.name,
        username: values.username,
        email: values.email || null,
        phoneNumber: values.phoneNumber || null,
        password: values.password ?? "",
        role: values.role,
        location: values.location,
        avatarUrl: values.avatarUrl || null,
        active: values.active,
        permissions: values.permissions,
      })
      setCurrentPage(1)
    }
    setRefreshKey((prev) => prev + 1)
  }

  const handleToggleActive = async (emp: Employee) => {
    try {
      await employeeService.updateEmployeeStatus(emp.id, !emp.active)
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      console.error("Error updating employee status:", error)
      toast.add({
        type: "error",
        title: t.employees.statusError,
        description: getApiErrorMessage(error),
      })
    }
  }

  const handleDeleteEmployee = async (id: string) => {
    try {
      await employeeService.deleteEmployee(id)
      setSelectedIds((prev) => prev.filter((existing) => existing !== id))
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      console.error("Error deleting employee:", error)
      toast.add({
        type: "error",
        title: t.employees.deleteError,
        description: getApiErrorMessage(error),
      })
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return

    try {
      await employeeService.bulkDeleteEmployees(selectedIds)
      setSelectedIds([])
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      console.error("Error deleting selected employees:", error)
      toast.add({
        type: "error",
        title: t.employees.deleteError,
        description: getApiErrorMessage(error),
      })
    }
  }

  const handleExportCsv = async () => {
    try {
      const exportEmployees: Employee[] = []
      for (let page = 1; page <= totalPages; page += 1) {
        const response = await employeeService.listEmployees({
          search: appliedSearch.trim() || undefined,
          role: roleFilter === "all" ? undefined : (roleFilter as EmployeeRole),
          page,
          limit: PAGE_SIZE,
        })
        exportEmployees.push(...response.data.map(mapEmployeeRecord))
      }

      const header = [
        "Person ID",
        "Name",
        "Username",
        "Email",
        "Phone Number",
        "Role",
        "Location",
        "Status",
      ]
      const rows = exportEmployees.map((emp) => [
        String(emp.personId),
        `"${emp.name.replace(/"/g, '""')}"`,
        emp.username,
        emp.email,
        emp.phoneNumber,
        emp.role,
        `"${emp.location.replace(/"/g, '""')}"`,
        emp.active ? "Active" : "Inactive",
      ])
      const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n")
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = "employees.csv"
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error exporting employees:", error)
      toast.add({
        type: "error",
        title: t.employees.requestError,
        description: getApiErrorMessage(error),
      })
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
              placeholder={t.employees.searchPlaceholder}
              className="h-9 bg-muted/40 pl-9 focus-visible:bg-background"
            />
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.employees.roleLabel}:
            </span>
            <Select
              value={roleFilter}
              onValueChange={(value) => {
                if (!value) return
                setRoleFilter(value)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-44 bg-background">
                <SelectValue>
                  {roleFilter === "all"
                    ? t.employees.allRoles
                    : roleLabels[roleFilter as EmployeeRole]}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.employees.allRoles}</SelectItem>
                <SelectItem value="admin">{t.employees.roleAdmin}</SelectItem>
                <SelectItem value="manager">
                  {t.employees.roleManager}
                </SelectItem>
                <SelectItem value="cashier">
                  {t.employees.roleCashier}
                </SelectItem>
                <SelectItem value="inventory">
                  {t.employees.roleInventory}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="submit"
            className="h-9 gap-1.5 bg-blue-600 px-4 text-white hover:bg-blue-700"
          >
            <Search className="size-4" />
            <span>{t.employees.search}</span>
          </Button>
        </form>

        <div className="flex items-center gap-2 self-end lg:self-auto">
          <Button
            type="button"
            onClick={handleOpenCreate}
            className="h-9 gap-1.5 bg-blue-600 px-4 text-white shadow-xs hover:bg-blue-700"
          >
            <Plus className="size-4" />
            <span>{t.employees.newEmployee}</span>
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
                <span>{t.employees.exportCsv}</span>
              </DropdownMenuItem>
              {selectedIds.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={handleDeleteSelected}
                  >
                    <Trash2 className="size-4" />
                    <span>{t.employees.deleteSelected}</span>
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
            {selectedIds.length} {t.employees.selectedCount}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
            >
              {t.employees.clearSelection}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteSelected}
            >
              <Trash2 className="size-3.5" />
              {t.employees.deleteSelected}
            </Button>
          </div>
        </div>
      )}

      {/* Main Employees Table Card */}
      <Card className="gap-0 overflow-hidden py-0 shadow-xs">
        <CardHeader className="flex flex-col gap-3 border-b bg-card px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {t.nav.employees}
            </h2>
            <Badge className="h-5.5 rounded-full bg-blue-600 px-2.5 text-xs font-semibold text-white tabular-nums">
              {employeeTotal}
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
                <span>{t.employees.last}</span>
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
                    aria-label={t.employees.columns}
                  />
                }
              >
                <Settings className="size-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t.employees.columns}</DropdownMenuLabel>
                  {(
                    [
                      { key: "personId", label: t.employees.personId },
                      { key: "email", label: t.employees.email },
                      { key: "phoneNumber", label: t.employees.phoneNumber },
                      { key: "role", label: t.employees.roleLabel },
                      { key: "status", label: t.employees.status },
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
          {isLoading && employees.length === 0 ? (
            <div className="space-y-2 p-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : employees.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <IdCard className="size-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                {t.employees.emptyTitle}
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {t.employees.emptyDesc}
              </p>
              <Button
                size="sm"
                onClick={handleOpenCreate}
                className="mt-2 bg-blue-600 text-white hover:bg-blue-700"
              >
                <Plus className="size-4" />
                {t.employees.newEmployee}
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
                      aria-label="Select all employees on this page"
                    />
                  </TableHead>
                  <TableHead className="w-32 text-xs font-semibold text-muted-foreground">
                    {t.employees.actions}
                  </TableHead>
                  {visibleColumns.personId && (
                    <TableHead className="w-24 text-xs font-semibold text-muted-foreground">
                      {t.employees.personId}
                    </TableHead>
                  )}
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.employees.name}
                  </TableHead>
                  {visibleColumns.email && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.employees.email}
                    </TableHead>
                  )}
                  {visibleColumns.phoneNumber && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.employees.phoneNumber}
                    </TableHead>
                  )}
                  {visibleColumns.role && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.employees.roleLabel}
                    </TableHead>
                  )}
                  {visibleColumns.status && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.employees.status}
                    </TableHead>
                  )}
                  {visibleColumns.avatar && (
                    <TableHead className="w-16 pr-5 text-right" />
                  )}
                </TableRow>
              </TableHeader>

              <TableBody>
                {employees.map((emp) => {
                  const isSelected = selectedIds.includes(emp.id)
                  return (
                    <TableRow
                      key={emp.id}
                      data-state={isSelected ? "selected" : undefined}
                      className="h-14"
                    >
                      <TableCell className="pl-5">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) =>
                            handleToggleRow(emp.id, Boolean(checked))
                          }
                          aria-label={`Select ${emp.name}`}
                        />
                      </TableCell>

                      <TableCell>
                        <div className="inline-flex items-center overflow-hidden rounded-lg border bg-background shadow-2xs">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(emp)}
                            className="h-7 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                          >
                            {t.employees.edit}
                          </button>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <button
                                  type="button"
                                  className="flex h-7 w-7 items-center justify-center border-l text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                  aria-label={`More actions for ${emp.name}`}
                                />
                              }
                            >
                              <MoreHorizontal className="size-3.5" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-40">
                              <DropdownMenuItem
                                onClick={() => handleOpenEdit(emp)}
                              >
                                <Pencil className="size-3.5" />
                                <span>{t.employees.edit}</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => handleToggleActive(emp)}
                              >
                                <Power className="size-3.5" />
                                <span>{t.employees.toggleStatus}</span>
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => handleDeleteEmployee(emp.id)}
                              >
                                <Trash2 className="size-3.5" />
                                <span>{t.employees.delete}</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>

                      {visibleColumns.personId && (
                        <TableCell className="font-medium text-foreground tabular-nums">
                          {emp.personId}
                        </TableCell>
                      )}

                      <TableCell>
                        <div className="flex flex-col">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(emp)}
                            className="w-fit text-left font-medium text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
                          >
                            {emp.name}
                          </button>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            @{emp.username} · {emp.location}
                          </span>
                        </div>
                      </TableCell>

                      {visibleColumns.email && (
                        <TableCell>
                          {emp.email ? (
                            <a
                              href={`mailto:${emp.email}`}
                              className="text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
                            >
                              {emp.email}
                            </a>
                          ) : (
                            <span className="text-muted-foreground/40">—</span>
                          )}
                        </TableCell>
                      )}

                      {visibleColumns.phoneNumber && (
                        <TableCell className="tabular-nums">
                          {emp.phoneNumber ? (
                            <a
                              href={`tel:${emp.phoneNumber}`}
                              className="text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
                            >
                              {emp.phoneNumber}
                            </a>
                          ) : (
                            <span className="text-muted-foreground/40">—</span>
                          )}
                        </TableCell>
                      )}

                      {visibleColumns.role && (
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={`gap-1 rounded-full px-2.5 text-xs font-medium ${ROLE_BADGE_STYLE[emp.role]}`}
                          >
                            <ShieldCheck className="size-3" />
                            {roleLabels[emp.role]}
                          </Badge>
                        </TableCell>
                      )}

                      {visibleColumns.status && (
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={
                              emp.active
                                ? "gap-1.5 rounded-full bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
                                : "gap-1.5 rounded-full bg-muted px-2.5 text-xs font-medium text-muted-foreground"
                            }
                          >
                            <span
                              className={`size-1.5 rounded-full ${
                                emp.active
                                  ? "bg-emerald-500"
                                  : "bg-muted-foreground/50"
                              }`}
                            />
                            {emp.active
                              ? t.employees.active
                              : t.employees.inactive}
                          </Badge>
                        </TableCell>
                      )}

                      {visibleColumns.avatar && (
                        <TableCell className="pr-5 text-right">
                          <div className="flex justify-end">
                            <Avatar className="size-9 ring-1 ring-border">
                              {resolveImageUrl(emp.avatarUrl) && (
                                <AvatarImage
                                  src={resolveImageUrl(emp.avatarUrl)}
                                  alt={emp.name}
                                  className="object-cover"
                                />
                              )}
                              <AvatarFallback className="bg-blue-600/10 text-xs font-semibold text-blue-700 dark:text-blue-300">
                                {getInitials(emp.name)}
                              </AvatarFallback>
                            </Avatar>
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

      <EmployeeFormDialog
        key={`${editingEmployee?.id ?? "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingEmployee={editingEmployee}
        onSubmit={handleSaveEmployee}
      />
    </div>
  )
}

export default EmployeeView
