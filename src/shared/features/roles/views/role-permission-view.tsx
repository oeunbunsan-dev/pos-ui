"use client"

import * as React from "react"
import Link from "next/link"
import {
  Info,
  Loader2,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"
import {
  type EmployeeRole,
  type ModuleCrudPermissions,
  type PermissionModule,
  type RolePermissionItem,
  roleService,
  type RoleSummary,
} from "@/src/shared/apis/services/role.service"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import {
  getApiErrorMessage,
  getApiErrorStatus,
} from "@/src/shared/utils/api-error"

type CrudField = keyof ModuleCrudPermissions

export function RolePermissionView() {
  const { t } = useAppSettings()
  const rp = t.rolesPage

  const [activeTab, setActiveTab] = React.useState<"permissions" | "roles">(
    "permissions",
  )
  const [roles, setRoles] = React.useState<RoleSummary[]>([])
  const [selectedRole, setSelectedRole] = React.useState<EmployeeRole>("cashier")
  const [draftPermissions, setDraftPermissions] = React.useState<
    Record<EmployeeRole, RolePermissionItem[]>
  >({} as Record<EmployeeRole, RolePermissionItem[]>)
  const [dirtyRoles, setDirtyRoles] = React.useState<Set<EmployeeRole>>(
    () => new Set(),
  )
  const [loading, setLoading] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [forbidden, setForbidden] = React.useState(false)

  React.useEffect(() => {
    let cancelled = false

    const fetchRoles = async () => {
      try {
        const data = await roleService.listRoles()
        if (cancelled) {
          return
        }
        const allowedRoles = data.roles.filter(
          (r) => r.role === "admin" || r.role === "cashier",
        )
        setRoles(allowedRoles)

        const initialDraft = {} as Record<EmployeeRole, RolePermissionItem[]>
        for (const item of allowedRoles) {
          initialDraft[item.role] = item.permissions.map((p) => ({ ...p }))
        }
        setDraftPermissions(initialDraft)
        setDirtyRoles(new Set())

        const defaultRole =
          allowedRoles.find((r) => !r.isSystemAdmin)?.role ??
          allowedRoles[0]?.role ??
          "cashier"
        setSelectedRole((prev) =>
          allowedRoles.some((r) => r.role === prev) ? prev : defaultRole,
        )
      } catch (error) {
        if (cancelled) {
          return
        }
        if (getApiErrorStatus(error) === 403) {
          setForbidden(true)
        } else {
          toast.add({
            type: "error",
            title: rp.loadErrorTitle,
            description: getApiErrorMessage(error),
          })
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void fetchRoles()

    return () => {
      cancelled = true
    }
  }, [rp.loadErrorTitle])

  const activeRoleSummary = React.useMemo(
    () => roles.find((r) => r.role === selectedRole) ?? null,
    [roles, selectedRole],
  )

  const isLockedAdmin = activeRoleSummary?.isSystemAdmin ?? false
  const currentRows = draftPermissions[selectedRole] ?? []
  const isDirty = dirtyRoles.has(selectedRole)

  const handleToggleCell = (
    module: PermissionModule,
    field: CrudField,
    checked: boolean,
  ) => {
    if (isLockedAdmin) {
      return
    }

    setDraftPermissions((prev) => {
      const existing = prev[selectedRole] ?? []
      const updated = existing.map((row) =>
        row.module === module ? { ...row, [field]: checked } : row,
      )
      return { ...prev, [selectedRole]: updated }
    })

    setDirtyRoles((prev) => {
      const next = new Set(prev)
      next.add(selectedRole)
      return next
    })
  }

  const handleSave = async () => {
    if (isLockedAdmin || !currentRows.length) {
      return
    }

    setSaving(true)
    try {
      const updated = await roleService.updateRolePermissions(
        selectedRole,
        currentRows,
      )

      setRoles((prev) =>
        prev.map((r) =>
          r.role === selectedRole
            ? { ...r, permissions: updated.permissions.map((p) => ({ ...p })) }
            : r,
        ),
      )
      setDraftPermissions((prev) => ({
        ...prev,
        [selectedRole]: updated.permissions.map((p) => ({ ...p })),
      }))
      setDirtyRoles((prev) => {
        const next = new Set(prev)
        next.delete(selectedRole)
        return next
      })

      const roleLabel = rp.roleNames[selectedRole] ?? selectedRole
      toast.add({
        type: "success",
        title: rp.savedTitle,
        description: rp.savedDesc.replace("{role}", roleLabel),
      })
    } catch (error) {
      toast.add({
        type: "error",
        title: rp.saveErrorTitle,
        description: getApiErrorMessage(error),
      })
    } finally {
      setSaving(false)
    }
  }

  const handleSelectRoleFromTable = (role: EmployeeRole) => {
    setSelectedRole(role)
    setActiveTab("permissions")
  }

  if (forbidden) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <Card className="flex max-w-md flex-col items-center gap-4 p-8 text-center shadow-xs">
          <div className="flex size-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-600">
            <ShieldAlert className="size-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-foreground">
              {rp.forbiddenTitle}
            </h2>
            <p className="text-sm text-muted-foreground">{rp.forbiddenDesc}</p>
          </div>
          <Button
            render={<Link href="/dashboard" />}
            className="mt-1 bg-blue-600 text-white hover:bg-blue-700"
          >
            {t.common.backToDashboard}
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Page Header & Breadcrumb (matches reference design) */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {rp.title}
        </h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground/80">
            {rp.breadcrumbParent}
          </span>
          <span aria-hidden="true" className="text-muted-foreground/60">
            •
          </span>
          <span>{rp.breadcrumbCurrent}</span>
        </div>
      </div>

      {/* Main Card with Two Line Tabs */}
      <Card className="gap-0 overflow-hidden rounded-xl border bg-card py-0 shadow-xs">
        <Tabs
          value={activeTab}
          onValueChange={(val) =>
            setActiveTab(val as "permissions" | "roles")
          }
          className="gap-0"
        >
          <div className="border-b px-5 pt-2">
            <TabsList
              variant="line"
              className="h-11 gap-6 bg-transparent p-0"
            >
              <TabsTrigger
                value="permissions"
                className="h-11 flex-none gap-2 rounded-none px-1 pb-2.5 text-sm font-medium text-muted-foreground data-active:font-semibold data-active:text-foreground after:bottom-0 after:h-0.5 after:bg-foreground"
              >
                <ShieldCheck className="size-4" />
                <span>{rp.tabPermissions}</span>
              </TabsTrigger>
              <TabsTrigger
                value="roles"
                className="h-11 flex-none gap-2 rounded-none px-1 pb-2.5 text-sm font-medium text-muted-foreground data-active:font-semibold data-active:text-foreground after:bottom-0 after:h-0.5 after:bg-foreground"
              >
                <Shield className="size-4" />
                <span>{rp.tabUserRoles}</span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* TAB 1: Permission Settings Matrix */}
          <TabsContent value="permissions" className="mt-0">
            <div className="px-6 pt-5 pb-4">
              <div className="mb-2.5 flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <span>{rp.userRoleLabel}</span>
                <span className="text-rose-500">*</span>
              </div>

              {loading ? (
                <div className="flex flex-wrap gap-6 py-1">
                  {Array.from({ length: 2 }).map((_, idx) => (
                    <Skeleton key={idx} className="h-5 w-28 rounded-md" />
                  ))}
                </div>
              ) : (
                <RadioGroup
                  value={selectedRole}
                  onValueChange={(value) =>
                    setSelectedRole(value as EmployeeRole)
                  }
                  className="flex flex-wrap items-center gap-x-7 gap-y-3"
                >
                  {roles.map((item) => {
                    const roleId = `role-radio-${item.role}`
                    const label = rp.roleNames[item.role] ?? item.role
                    return (
                      <label
                        key={item.role}
                        htmlFor={roleId}
                        className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-foreground select-none"
                      >
                        <RadioGroupItem
                          id={roleId}
                          value={item.role}
                          className="size-[18px] border-muted-foreground/40 data-checked:border-blue-600 data-checked:bg-blue-600 data-checked:text-white dark:data-checked:bg-blue-600"
                        />
                        <span>{label}</span>
                      </label>
                    )
                  })}
                </RadioGroup>
              )}

              {!loading && isLockedAdmin && (
                <div className="mt-4 flex items-center gap-2 rounded-lg border border-blue-200/70 bg-blue-50/70 px-3.5 py-2.5 text-xs text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300">
                  <Info className="size-4 shrink-0" />
                  <span>{rp.adminLockedNotice}</span>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-y bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-16 pl-6 text-xs font-semibold text-muted-foreground" />
                    <TableHead className="min-w-[240px] text-xs font-semibold text-muted-foreground">
                      {rp.colModule}
                    </TableHead>
                    <TableHead className="w-28 text-center text-xs font-semibold text-muted-foreground">
                      {rp.colCreate}
                    </TableHead>
                    <TableHead className="w-28 text-center text-xs font-semibold text-muted-foreground">
                      {rp.colView}
                    </TableHead>
                    <TableHead className="w-28 text-center text-xs font-semibold text-muted-foreground">
                      {rp.colEdit}
                    </TableHead>
                    <TableHead className="w-28 pr-6 text-center text-xs font-semibold text-muted-foreground">
                      {rp.colDelete}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading
                    ? Array.from({ length: 8 }).map((_, idx) => (
                        <TableRow key={idx} className="h-14 border-dashed">
                          <TableCell className="pl-6">
                            <Skeleton className="h-4 w-5" />
                          </TableCell>
                          <TableCell>
                            <Skeleton className="h-4 w-48" />
                          </TableCell>
                          {Array.from({ length: 4 }).map((__, colIdx) => (
                            <TableCell key={colIdx} className="text-center">
                              <Skeleton className="mx-auto size-[18px] rounded-[4px]" />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))
                    : currentRows.map((row, index) => {
                        const moduleLabel =
                          rp.moduleNames[row.module] ?? row.module
                        return (
                          <TableRow
                            key={row.module}
                            className="h-14 border-b border-dashed border-border/70 transition-colors hover:bg-muted/25"
                          >
                            <TableCell className="pl-6 text-sm text-muted-foreground tabular-nums">
                              {index + 1}
                            </TableCell>
                            <TableCell className="text-sm font-medium text-foreground">
                              {moduleLabel}
                            </TableCell>
                            {(
                              [
                                "canCreate",
                                "canView",
                                "canEdit",
                                "canDelete",
                              ] as const
                            ).map((field, colIdx) => (
                              <TableCell
                                key={field}
                                className={
                                  colIdx === 3
                                    ? "pr-6 text-center"
                                    : "text-center"
                                }
                              >
                                <div className="flex items-center justify-center">
                                  <Checkbox
                                    checked={row[field]}
                                    disabled={isLockedAdmin || saving}
                                    onCheckedChange={(checked) =>
                                      handleToggleCell(
                                        row.module,
                                        field,
                                        Boolean(checked),
                                      )
                                    }
                                    aria-label={`${moduleLabel} - ${field}`}
                                    className="size-[18px] rounded-[5px] border-muted-foreground/35 data-checked:border-blue-600 data-checked:bg-blue-600 data-checked:text-white dark:data-checked:bg-blue-600"
                                  />
                                </div>
                              </TableCell>
                            ))}
                          </TableRow>
                        )
                      })}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-end border-t bg-background/60 px-6 py-4">
              <Button
                type="button"
                onClick={handleSave}
                disabled={loading || saving || isLockedAdmin || !isDirty}
                className="h-10 gap-2 rounded-lg bg-slate-900 px-5 text-sm font-medium text-white shadow-xs hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
              >
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                <span>{saving ? rp.savingButton : rp.saveButton}</span>
              </Button>
            </div>
          </TabsContent>

          {/* TAB 2: User Roles & Account Counts */}
          <TabsContent value="roles" className="mt-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-b bg-muted/40 hover:bg-muted/40">
                    <TableHead className="w-20 pl-6 text-xs font-semibold text-muted-foreground" />
                    <TableHead className="min-w-[260px] text-xs font-semibold text-muted-foreground">
                      {rp.colRole}
                    </TableHead>
                    <TableHead className="w-60 pr-6 text-xs font-semibold text-muted-foreground">
                      {rp.colUserCount}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading
                    ? Array.from({ length: 2 }).map((_, idx) => (
                        <TableRow key={idx} className="h-14 border-dashed">
                          <TableCell className="pl-6">
                            <Skeleton className="h-4 w-5" />
                          </TableCell>
                          <TableCell>
                            <Skeleton className="h-4 w-44" />
                          </TableCell>
                          <TableCell className="pr-6">
                            <Skeleton className="h-6 w-24 rounded-md" />
                          </TableCell>
                        </TableRow>
                      ))
                    : roles.map((item, index) => {
                        const roleLabel =
                          rp.roleNames[item.role] ?? item.role
                        const countText = rp.accountsSuffix.replace(
                          "{count}",
                          String(item.userCount),
                        )
                        return (
                          <TableRow
                            key={item.role}
                            onClick={() => handleSelectRoleFromTable(item.role)}
                            className="h-14 cursor-pointer border-b border-dashed border-border/70 transition-colors hover:bg-muted/35"
                          >
                            <TableCell className="pl-6 text-sm text-muted-foreground tabular-nums">
                              {index + 1}
                            </TableCell>
                            <TableCell className="text-sm font-medium text-foreground">
                              {roleLabel}
                            </TableCell>
                            <TableCell className="pr-6">
                              <Badge
                                variant="secondary"
                                className="rounded-md border-0 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-600 tabular-nums dark:bg-blue-500/15 dark:text-blue-400"
                              >
                                {countText}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        )
                      })}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  )
}
