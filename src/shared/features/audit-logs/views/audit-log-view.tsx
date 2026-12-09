"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  ScrollText,
  Search,
  ShieldAlert,
  X,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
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
import {
  auditLogService,
  type AuditActorOption,
  type AuditLogApiRecord,
} from "@/src/shared/apis/services/audit-log.service"
import { AuditLogDetailSheet } from "@/src/shared/features/audit-logs/components/audit-log-detail-sheet"
import {
  ACTION_BADGE_STYLES,
  AUDIT_ACTION_KEYS,
  AUDIT_ENTITY_TYPES,
  formatAuditTimestamp,
  getActionTone,
} from "@/src/shared/features/audit-logs/data/audit-log-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { formatApiError, getApiErrorStatus } from "@/src/shared/utils/api-error"
import { devLog } from "@/src/shared/utils/logger"

const PAGE_SIZE = 20

export function AuditLogView() {
  const { locale, t } = useAppSettings()

  const [logs, setLogs] = React.useState<AuditLogApiRecord[]>([])
  const [actors, setActors] = React.useState<AuditActorOption[]>([])
  const [loadedKey, setLoadedKey] = React.useState<string>("")
  const [requestError, setRequestError] = React.useState<unknown>(null)
  const [isForbidden, setIsForbidden] = React.useState(false)

  // Filter states
  const [searchInput, setSearchInput] = React.useState("")
  const [appliedSearch, setAppliedSearch] = React.useState("")
  const [entityType, setEntityType] = React.useState<string>("all")
  const [actionFilter, setActionFilter] = React.useState<string>("all")
  const [actorId, setActorId] = React.useState<string>("all")
  const [fromDate, setFromDate] = React.useState<string>("")
  const [toDate, setToDate] = React.useState<string>("")
  const [page, setPage] = React.useState(1)
  const [refreshTick, setRefreshTick] = React.useState(0)

  const [meta, setMeta] = React.useState({
    total: 0,
    page: 1,
    limit: PAGE_SIZE,
    totalPages: 1,
  })

  // Detail drawer state
  const [detailOpen, setDetailOpen] = React.useState(false)
  const [selectedLog, setSelectedLog] =
    React.useState<AuditLogApiRecord | null>(null)
  const [isLoadingDetail, setIsLoadingDetail] = React.useState(false)

  // Load employees list once for Actor filter dropdown
  React.useEffect(() => {
    let active = true
    auditLogService.listActors().then((list) => {
      if (active && list.length > 0) {
        setActors(list)
      }
    })
    return () => {
      active = false
    }
  }, [])

  // Merge any actors seen in loaded logs so dropdown always includes historical actors
  const actorOptions = React.useMemo(() => {
    const map = new Map<string, AuditActorOption>()
    for (const actor of actors) {
      map.set(actor.id, actor)
    }
    for (const log of logs) {
      if (log.actorId && !map.has(log.actorId)) {
        map.set(log.actorId, {
          id: log.actorId,
          name: log.actorName || log.actorEmail || log.actorId,
        })
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [actors, logs])

  const requestKey = React.useMemo(
    () =>
      JSON.stringify({
        appliedSearch,
        entityType,
        actionFilter,
        actorId,
        fromDate,
        toDate,
        page,
        refreshTick,
      }),
    [
      appliedSearch,
      entityType,
      actionFilter,
      actorId,
      fromDate,
      toDate,
      page,
      refreshTick,
    ],
  )
  const isLoading = loadedKey !== requestKey

  React.useEffect(() => {
    let active = true

    auditLogService
      .listAuditLogs({
        search: appliedSearch || undefined,
        entityType: entityType === "all" ? undefined : entityType,
        action: actionFilter === "all" ? undefined : actionFilter,
        actorId: actorId === "all" ? undefined : actorId,
        from: fromDate ? `${fromDate}T00:00:00.000Z` : undefined,
        to: toDate ? `${toDate}T23:59:59.999Z` : undefined,
        page,
        limit: PAGE_SIZE,
      })
      .then((res) => {
        if (!active) return
        setLogs(res.data)
        setMeta(res.meta)
        setRequestError(null)
        setIsForbidden(false)
        setLoadedKey(requestKey)
      })
      .catch((error) => {
        if (!active) return
        devLog.error("Failed to fetch audit logs:", error)
        const status = getApiErrorStatus(error)
        if (status === 403) {
          setIsForbidden(true)
          setRequestError(null)
          setLogs([])
          setLoadedKey(requestKey)
          return
        }
        setIsForbidden(false)
        setRequestError(error)
        setLoadedKey(requestKey)
      })

    return () => {
      active = false
    }
  }, [
    appliedSearch,
    entityType,
    actionFilter,
    actorId,
    fromDate,
    toDate,
    page,
    requestKey,
  ])

  const errorMessage = requestError
    ? formatApiError(requestError, t.auditLogs.requestError)
    : null

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    setAppliedSearch(searchInput.trim())
  }

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    entityType !== "all" ||
    actionFilter !== "all" ||
    actorId !== "all" ||
    Boolean(fromDate) ||
    Boolean(toDate)

  const handleClearFilters = () => {
    setSearchInput("")
    setAppliedSearch("")
    setEntityType("all")
    setActionFilter("all")
    setActorId("all")
    setFromDate("")
    setToDate("")
    setPage(1)
  }

  const handleOpenDetail = async (row: AuditLogApiRecord) => {
    setSelectedLog(row)
    setDetailOpen(true)
    if (!row.id) return

    setIsLoadingDetail(true)
    try {
      const full = await auditLogService.getAuditLogById(row.id)
      setSelectedLog(full)
    } catch (error) {
      devLog.warn("Unable to fetch full audit log detail, using list row", error)
    } finally {
      setIsLoadingDetail(false)
    }
  }

  if (isForbidden) {
    return (
      <Card className="mx-auto mt-8 max-w-lg border shadow-xs">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-600">
            <ShieldAlert className="size-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-foreground">
              {t.auditLogs.forbiddenTitle}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t.auditLogs.forbiddenDesc}
            </p>
          </div>
          <Button
            variant="outline"
            render={<Link href="/dashboard" />}
            className="mt-1"
          >
            {t.common.backToDashboard}
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              {t.auditLogs.title}
            </h2>
            <Badge
              variant="secondary"
              className="border-0 bg-blue-500/10 text-[11px] font-medium text-blue-700 ring-1 ring-blue-500/20 dark:text-blue-300"
            >
              {t.auditLogs.adminOnlyBadge}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {t.auditLogs.subtitle}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setRefreshTick((prev) => prev + 1)}
          disabled={isLoading}
          className="h-9 gap-2 rounded-lg"
        >
          <RefreshCw
            className={`size-3.5 ${isLoading ? "animate-spin" : ""}`}
          />
          <span>{t.auditLogs.refresh}</span>
        </Button>
      </div>

      {errorMessage && (
        <Alert variant="destructive" className="bg-destructive/5">
          <AlertCircle className="size-4" />
          <AlertTitle>{t.auditLogs.requestError}</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      {/* Filters + Table Card */}
      <Card className="overflow-hidden border shadow-2xs">
        <CardHeader className="space-y-3 border-b bg-muted/20 p-4">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-wrap items-center gap-2.5"
          >
            <div className="relative min-w-[240px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t.auditLogs.searchPlaceholder}
                className="h-9 bg-background pl-9 text-sm"
              />
            </div>

            <Button type="submit" size="sm" className="h-9 rounded-lg px-4">
              {t.auditLogs.search}
            </Button>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
                className="h-9 gap-1.5 rounded-lg text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
                <span>{t.auditLogs.clearFilters}</span>
              </Button>
            )}
          </form>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {/* Module / Entity Type */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                {t.auditLogs.moduleLabel}
              </label>
              <Select
                value={entityType}
                onValueChange={(value) => {
                  setEntityType(value ?? "all")
                  setPage(1)
                }}
              >
                <SelectTrigger className="h-9 w-full bg-background text-xs">
                  <SelectValue placeholder={t.auditLogs.allModules} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t.auditLogs.allModules}</SelectItem>
                  {AUDIT_ENTITY_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t.auditLogs.modules[type] ?? type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Action */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                {t.auditLogs.actionLabel}
              </label>
              <Select
                value={actionFilter}
                onValueChange={(value) => {
                  setActionFilter(value ?? "all")
                  setPage(1)
                }}
              >
                <SelectTrigger className="h-9 w-full bg-background text-xs">
                  <SelectValue placeholder={t.auditLogs.allActions} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t.auditLogs.allActions}</SelectItem>
                  {AUDIT_ACTION_KEYS.map((key) => (
                    <SelectItem key={key} value={key}>
                      {t.auditLogs.actions[key] ?? key}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Employee (actorId) */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                {t.auditLogs.employeeLabel}
              </label>
              <Select
                value={actorId}
                onValueChange={(value) => {
                  setActorId(value ?? "all")
                  setPage(1)
                }}
              >
                <SelectTrigger className="h-9 w-full bg-background text-xs">
                  <SelectValue placeholder={t.auditLogs.allEmployees} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">
                    {t.auditLogs.allEmployees}
                  </SelectItem>
                  {actorOptions.map((actor) => (
                    <SelectItem key={actor.id} value={actor.id}>
                      {actor.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Date From */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                {t.auditLogs.fromLabel}
              </label>
              <Input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value)
                  setPage(1)
                }}
                className="h-9 bg-background text-xs"
              />
            </div>

            {/* Date To */}
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-medium text-muted-foreground">
                {t.auditLogs.toLabel}
              </label>
              <Input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value)
                  setPage(1)
                }}
                className="h-9 bg-background text-xs"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="w-[185px] text-xs font-semibold">
                    {t.auditLogs.colTimestamp}
                  </TableHead>
                  <TableHead className="w-[165px] text-xs font-semibold">
                    {t.auditLogs.colEmployee}
                  </TableHead>
                  <TableHead className="w-[190px] text-xs font-semibold">
                    {t.auditLogs.colAction}
                  </TableHead>
                  <TableHead className="text-xs font-semibold">
                    {t.auditLogs.colSummary}
                  </TableHead>
                  <TableHead className="w-[130px] text-right text-xs font-semibold">
                    {t.auditLogs.colIp}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <TableRow key={idx}>
                      <TableCell>
                        <Skeleton className="h-4 w-32" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-28" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-28 rounded-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-64" />
                      </TableCell>
                      <TableCell className="text-right">
                        <Skeleton className="ml-auto h-4 w-20" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-14 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                        <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
                          <ScrollText className="size-5" />
                        </div>
                        <p className="text-sm font-medium text-foreground">
                          {t.auditLogs.emptyTitle}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {t.auditLogs.emptyDesc}
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((log) => {
                    const tone = getActionTone(log.action)
                    const actionLabel =
                      t.auditLogs.actions[log.action] ?? log.action
                    const moduleLabel = log.entityType
                      ? (t.auditLogs.modules[log.entityType] ?? log.entityType)
                      : null

                    return (
                      <TableRow
                        key={log.id}
                        onClick={() => handleOpenDetail(log)}
                        className="cursor-pointer transition-colors hover:bg-muted/50"
                      >
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                          {formatAuditTimestamp(log.createdAt, locale)}
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-xs font-medium text-foreground">
                              {log.actorName || t.auditLogs.systemActor}
                            </span>
                            {log.actorRole && (
                              <span className="text-[11px] text-muted-foreground capitalize">
                                {log.actorRole}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            <Badge
                              variant="secondary"
                              className={`border-0 text-[11px] font-medium ${ACTION_BADGE_STYLES[tone]}`}
                            >
                              {actionLabel}
                            </Badge>
                            {moduleLabel && (
                              <span className="text-[10px] text-muted-foreground">
                                {moduleLabel}
                              </span>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="max-w-[420px]">
                          <p className="truncate text-xs text-foreground">
                            {log.summary || actionLabel}
                          </p>
                          {log.entityId && (
                            <span className="font-mono text-[10px] text-muted-foreground">
                              ID: {log.entityId}
                            </span>
                          )}
                        </TableCell>

                        <TableCell className="text-right font-mono text-xs text-muted-foreground">
                          {log.ipAddress || log.ip || t.auditLogs.unknownIp}
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/15 px-4 py-3 text-xs text-muted-foreground">
            <span>
              <strong className="font-medium text-foreground">
                {meta.total}
              </strong>{" "}
              {t.auditLogs.totalEvents}
            </span>

            <div className="flex items-center gap-2">
              <span>
                {t.auditLogs.pageOf}{" "}
                <strong className="font-medium text-foreground">
                  {meta.page}
                </strong>{" "}
                / {meta.totalPages}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={meta.page <= 1 || isLoading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 gap-1 px-2.5 text-xs"
                >
                  <ChevronLeft className="size-3.5" />
                  <span>{t.auditLogs.prev}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={meta.page >= meta.totalPages || isLoading}
                  onClick={() =>
                    setPage((p) => Math.min(meta.totalPages, p + 1))
                  }
                  className="h-8 gap-1 px-2.5 text-xs"
                >
                  <span>{t.auditLogs.next}</span>
                  <ChevronRight className="size-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <AuditLogDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        log={selectedLog}
        isLoadingDetail={isLoadingDetail}
      />
    </div>
  )
}
