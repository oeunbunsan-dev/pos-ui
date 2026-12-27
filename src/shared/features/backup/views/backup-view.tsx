"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  DatabaseBackup,
  Download,
  FileJson,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Upload,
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
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import {
  backupService,
  type BackupSnapshotPayload,
  type BackupSummaryResponse,
} from "@/src/shared/apis/services/backup.service"
import { roleService } from "@/src/shared/apis/services/role.service"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import {
  getApiErrorMessage,
  getApiErrorStatus,
} from "@/src/shared/utils/api-error"
import tokenStorage, { isAdminToken } from "@/src/shared/utils/token"

const TABLE_LABELS: Record<string, string> = {
  items: "Items",
  itemUnits: "Item Units",
  categories: "Categories",
  units: "Units",
  unitPresets: "Unit Presets",
  sales: "Sales",
  saleLines: "Sale Lines",
  customers: "Customers",
  customerDebtLedger: "Debt Ledger",
  suppliers: "Suppliers",
  supplierItemCodes: "Supplier Codes",
  receivings: "Receivings",
  receivingLines: "Receiving Lines",
  employees: "Employees",
  rolePermissions: "Role Permissions",
  storeSettings: "Store Settings",
  auditLogs: "Audit Logs",
}

function buildBackupFilename(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`
  return `ekran-pos-backup-${stamp}.json`
}

function countSnapshotRecords(snapshot: BackupSnapshotPayload): number {
  if (typeof snapshot.totalRecords === "number") {
    return snapshot.totalRecords
  }
  return Object.values(snapshot.tables ?? {}).reduce(
    (sum, rows) => sum + (Array.isArray(rows) ? rows.length : 0),
    0,
  )
}

export function BackupView() {
  const { t } = useAppSettings()
  const bp = t.backupPage
  const rp = t.rolesPage

  const [summary, setSummary] = React.useState<BackupSummaryResponse | null>(
    null,
  )
  const [loading, setLoading] = React.useState(true)
  const [refreshing, setRefreshing] = React.useState(false)
  const [exporting, setExporting] = React.useState(false)
  const [restoring, setRestoring] = React.useState(false)
  const [forbidden, setForbidden] = React.useState(false)

  const [selectedFileName, setSelectedFileName] = React.useState<string>("")
  const [parsedSnapshot, setParsedSnapshot] =
    React.useState<BackupSnapshotPayload | null>(null)
  const [fileError, setFileError] = React.useState<string>("")
  const [confirmOpen, setConfirmOpen] = React.useState(false)

  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  const fetchSummaryData = React.useCallback(async () => {
    const token = await tokenStorage.getAccessToken()
    const isAdmin = isAdminToken(token)
    if (!isAdmin) {
      try {
        const me = await roleService.getMyPermissions()
        if (!me.isSystemAdmin) {
          setForbidden(true)
          return
        }
      } catch {
        setForbidden(true)
        return
      }
    }

    const data = await backupService.getSummary()
    setSummary(data)
  }, [])

  const handleRefresh = React.useCallback(async () => {
    setRefreshing(true)
    try {
      await fetchSummaryData()
    } catch (error) {
      if (getApiErrorStatus(error) === 403) {
        setForbidden(true)
      } else {
        toast.add({
          type: "error",
          title: bp.loadErrorTitle,
          description: getApiErrorMessage(error),
        })
      }
    } finally {
      setRefreshing(false)
    }
  }, [bp.loadErrorTitle, fetchSummaryData])

  React.useEffect(() => {
    let cancelled = false
    const run = async () => {
      try {
        await fetchSummaryData()
      } catch (error) {
        if (cancelled) return
        if (getApiErrorStatus(error) === 403) {
          setForbidden(true)
        } else {
          toast.add({
            type: "error",
            title: bp.loadErrorTitle,
            description: getApiErrorMessage(error),
          })
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [bp.loadErrorTitle, fetchSummaryData])

  const handleExport = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const snapshot = await backupService.exportBackup()
      const filename = buildBackupFilename()
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: "application/json;charset=utf-8",
      })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)

      const count = countSnapshotRecords(snapshot)
      toast.add({
        type: "success",
        title: bp.exportSuccessTitle,
        description: bp.exportSuccessDesc
          .replace("{count}", count.toLocaleString())
          .replace("{filename}", filename),
      })
    } catch (error) {
      toast.add({
        type: "error",
        title: bp.exportErrorTitle,
        description: getApiErrorMessage(error),
      })
    } finally {
      setExporting(false)
    }
  }

  const handleClearFile = () => {
    setSelectedFileName("")
    setParsedSnapshot(null)
    setFileError("")
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setFileError("")
    setSelectedFileName(file.name)

    try {
      const text = await file.text()
      const raw = JSON.parse(text) as Partial<BackupSnapshotPayload>
      if (
        !raw ||
        raw.app !== "ekran-pos" ||
        typeof raw.version !== "number" ||
        raw.version < 1 ||
        !raw.tables ||
        typeof raw.tables !== "object"
      ) {
        setParsedSnapshot(null)
        setFileError(bp.invalidFileError)
        return
      }
      setParsedSnapshot(raw as BackupSnapshotPayload)
    } catch {
      setParsedSnapshot(null)
      setFileError(bp.invalidFileError)
    }
  }

  const handleConfirmRestore = async () => {
    if (!parsedSnapshot || restoring) return
    setRestoring(true)
    try {
      const result = await backupService.restoreBackup(parsedSnapshot)
      setConfirmOpen(false)
      handleClearFile()
      toast.add({
        type: "success",
        title: bp.restoreSuccessTitle,
        description: bp.restoreSuccessDesc.replace(
          "{count}",
          result.totalRecords.toLocaleString(),
        ),
      })
      await handleRefresh()
    } catch (error) {
      setConfirmOpen(false)
      toast.add({
        type: "error",
        title: bp.restoreErrorTitle,
        description: getApiErrorMessage(error),
      })
    } finally {
      setRestoring(false)
    }
  }

  const snapshotRecordCount = parsedSnapshot
    ? countSnapshotRecords(parsedSnapshot)
    : 0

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
      {/* Page Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {bp.title}
          </h1>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground/80">
              {bp.breadcrumbParent}
            </span>
            <span aria-hidden="true" className="text-muted-foreground/60">
              •
            </span>
            <span>{bp.breadcrumbCurrent}</span>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loading || refreshing}
          onClick={() => void handleRefresh()}
          className="w-fit gap-1.5"
        >
          <RefreshCw
            className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          <span>{bp.refreshButton}</span>
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">{bp.subtitle}</p>

      {/* Export & Restore Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Export Full Backup */}
        <Card className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-5 shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                <DatabaseBackup className="size-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  {bp.exportTitle}
                </h2>
                <p className="text-xs text-muted-foreground">
                  JSON (.json) · {summary?.tableCount ?? 17} {bp.tablesLabel}
                </p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">{bp.exportDesc}</p>
          </div>

          <div className="flex items-center justify-between gap-3 border-t pt-4">
            <div className="text-xs text-muted-foreground tabular-nums">
              {loading ? (
                <Skeleton className="h-4 w-28" />
              ) : (
                <span>
                  {bp.recordsLabel}:{" "}
                  <strong className="text-foreground">
                    {(summary?.totalRecords ?? 0).toLocaleString()}
                  </strong>
                </span>
              )}
            </div>
            <Button
              type="button"
              onClick={() => void handleExport()}
              disabled={loading || exporting}
              className="gap-2 bg-blue-600 text-white hover:bg-blue-700"
            >
              {exporting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              <span>{exporting ? bp.exportingButton : bp.exportButton}</span>
            </Button>
          </div>
        </Card>

        {/* Restore from Backup */}
        <Card className="flex flex-col justify-between gap-4 rounded-xl border bg-card p-5 shadow-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                <Upload className="size-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  {bp.restoreTitle}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {bp.selectFileHint}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{bp.restoreWarning}</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />

            {!selectedFileName ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border/80 bg-muted/20 px-4 py-6 text-center transition-colors hover:border-blue-500/50 hover:bg-blue-500/5"
              >
                <FileJson className="size-6 text-muted-foreground" />
                <span className="text-sm font-medium text-foreground">
                  {bp.selectFilePrompt}
                </span>
                <span className="text-xs text-muted-foreground">
                  {bp.selectFileHint}
                </span>
              </button>
            ) : (
              <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {parsedSnapshot ? (
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="size-4 shrink-0 text-rose-600" />
                    )}
                    <span className="truncate font-medium text-foreground">
                      {selectedFileName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearFile}
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label={bp.clearFileButton}
                  >
                    <X className="size-3.5" />
                  </button>
                </div>

                {fileError ? (
                  <p className="text-rose-600 dark:text-rose-400">
                    {fileError}
                  </p>
                ) : (
                  parsedSnapshot && (
                    <div className="grid grid-cols-2 gap-2 border-t pt-2 text-[11px] text-muted-foreground">
                      <div>
                        <span>{bp.restoreRecordsLabel}: </span>
                        <strong className="text-foreground tabular-nums">
                          {snapshotRecordCount.toLocaleString()}
                        </strong>
                      </div>
                      {parsedSnapshot.exportedBy?.username && (
                        <div>
                          <span>{bp.exportedByLabel}: </span>
                          <strong className="text-foreground">
                            {parsedSnapshot.exportedBy.username}
                          </strong>
                        </div>
                      )}
                      {parsedSnapshot.exportedAt && (
                        <div className="col-span-2">
                          <span>{bp.exportedAtLabel}: </span>
                          <strong className="text-foreground tabular-nums">
                            {new Date(
                              parsedSnapshot.exportedAt,
                            ).toLocaleString()}
                          </strong>
                        </div>
                      )}
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t pt-4">
            <Button
              type="button"
              variant="destructive"
              disabled={!parsedSnapshot || restoring}
              onClick={() => setConfirmOpen(true)}
              className="gap-2"
            >
              {restoring ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Upload className="size-4" />
              )}
              <span>{restoring ? bp.restoringButton : bp.restoreButton}</span>
            </Button>
          </div>
        </Card>
      </div>

      {/* Live Database Overview */}
      <Card className="gap-0 overflow-hidden rounded-xl border bg-card py-0 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Database className="size-4 text-blue-600" />
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {bp.overviewTitle}
              </h2>
              <p className="text-xs text-muted-foreground">
                {bp.overviewSubtitle}
              </p>
            </div>
          </div>
          {!loading && summary && (
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="tabular-nums">
                {summary.tableCount} {bp.tablesLabel}
              </Badge>
              <Badge
                variant="secondary"
                className="bg-blue-500/10 text-blue-700 tabular-nums dark:text-blue-300"
              >
                {summary.totalRecords.toLocaleString()} {bp.recordsLabel}
              </Badge>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {loading
            ? Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className="space-y-1.5 rounded-lg border bg-muted/20 p-3"
                >
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-6 w-14" />
                </div>
              ))
            : summary &&
              Object.entries(summary.counts).map(([tableKey, rowCount]) => (
                <div
                  key={tableKey}
                  className="rounded-lg border bg-muted/20 p-3 transition-colors hover:bg-muted/35"
                >
                  <p className="truncate text-xs text-muted-foreground">
                    {TABLE_LABELS[tableKey] ?? tableKey}
                  </p>
                  <p className="mt-1 text-lg font-bold text-foreground tabular-nums">
                    {rowCount.toLocaleString()}
                  </p>
                </div>
              ))}
        </div>
      </Card>

      {/* Restore Confirmation Dialog */}
      <AlertDialog
        open={confirmOpen}
        onOpenChange={(nextOpen) => {
          if (!restoring) setConfirmOpen(nextOpen)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{bp.confirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {bp.confirmDesc.replace(
                "{count}",
                snapshotRecordCount.toLocaleString(),
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={restoring}>
              {bp.confirmCancel}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={restoring}
              onClick={() => void handleConfirmRestore()}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {restoring ? bp.restoringButton : bp.confirmAction}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
