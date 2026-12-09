"use client"

import * as React from "react"
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Globe,
  Hash,
  Loader2,
  Monitor,
  User,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { AuditLogApiRecord } from "@/src/shared/apis/services/audit-log.service"
import {
  ACTION_BADGE_STYLES,
  computeAuditDiff,
  formatAuditTimestamp,
  formatDiffValue,
  getActionTone,
} from "@/src/shared/features/audit-logs/data/audit-log-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface AuditLogDetailSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  log: AuditLogApiRecord | null
  isLoadingDetail?: boolean
}

export function AuditLogDetailSheet({
  open,
  onOpenChange,
  log,
  isLoadingDetail = false,
}: AuditLogDetailSheetProps) {
  const { locale, t } = useAppSettings()
  const [copiedForId, setCopiedForId] = React.useState<string | null>(null)
  const copiedId = Boolean(open && log?.id && copiedForId === log.id)

  const diffRows = React.useMemo(
    () => (log ? computeAuditDiff(log.before, log.after) : []),
    [log],
  )

  const handleCopyRequestId = async () => {
    if (!log?.requestId) return
    try {
      await navigator.clipboard.writeText(log.requestId)
      setCopiedForId(log.id)
      window.setTimeout(() => {
        setCopiedForId((current) => (current === log.id ? null : current))
      }, 1800)
    } catch {
      // Clipboard may be unavailable in insecure contexts
    }
  }

  const tone = log ? getActionTone(log.action) : "neutral"
  const localizedAction = log
    ? (t.auditLogs.actions[log.action] ?? log.action)
    : ""
  const localizedModule = log?.entityType
    ? (t.auditLogs.modules[log.entityType] ?? log.entityType)
    : t.auditLogs.emptyValue

  const ipDisplay = log?.ipAddress || log?.ip || t.auditLogs.unknownIp

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-xl"
      >
        <SheetHeader className="border-b px-5 py-4 pr-12">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle className="text-base font-semibold">
              {t.auditLogs.detailTitle}
            </SheetTitle>
            {log && (
              <Badge
                variant="secondary"
                className={`border-0 text-[11px] font-medium ${ACTION_BADGE_STYLES[tone]}`}
              >
                {localizedAction}
              </Badge>
            )}
          </div>
          <SheetDescription className="text-xs">
            {log?.summary || t.auditLogs.detailSubtitle}
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1">
          {!log ? null : (
            <div className="flex flex-col gap-5 p-5">
              {isLoadingDetail && (
                <div className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" />
                  <span>{t.auditLogs.detailLoading}</span>
                </div>
              )}

              {/* Request ID Banner */}
              {log.requestId && (
                <div className="flex items-center justify-between gap-3 rounded-xl border bg-muted/35 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-muted-foreground">
                      {t.auditLogs.requestIdLabel}
                    </p>
                    <p className="truncate font-mono text-xs font-semibold text-foreground">
                      {log.requestId}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCopyRequestId}
                    className="h-7 shrink-0 gap-1.5 px-2.5 text-xs"
                  >
                    {copiedId ? (
                      <>
                        <Check className="size-3.5 text-emerald-600" />
                        <span>{t.auditLogs.copied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" />
                        <span>{t.auditLogs.copyRequestId}</span>
                      </>
                    )}
                  </Button>
                </div>
              )}

              {/* Metadata Grid */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border bg-card p-3.5 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">
                      {t.auditLogs.timestampLabel}
                    </p>
                    <p className="text-xs font-medium tabular-nums">
                      {formatAuditTimestamp(log.createdAt, locale)}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <User className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">
                      {t.auditLogs.actorLabel}
                    </p>
                    <p className="truncate text-xs font-medium">
                      {log.actorName || t.auditLogs.systemActor}
                    </p>
                    {log.actorEmail && (
                      <p className="truncate text-[11px] text-muted-foreground">
                        {log.actorEmail}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Hash className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">
                      {t.auditLogs.colModule} / {t.auditLogs.entityIdLabel}
                    </p>
                    <p className="truncate text-xs font-medium">
                      {localizedModule}
                      {log.entityId ? (
                        <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
                          #{log.entityId}
                        </span>
                      ) : null}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Globe className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">
                      {t.auditLogs.ipAddressLabel}
                    </p>
                    <p className="truncate font-mono text-xs font-medium">
                      {ipDisplay}
                    </p>
                  </div>
                </div>

                {log.userAgent && (
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <Monitor className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="text-[11px] text-muted-foreground">
                        {t.auditLogs.userAgentLabel}
                      </p>
                      <p className="break-all text-[11px] text-muted-foreground">
                        {log.userAgent}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Before vs. After Diff */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold tracking-wide text-foreground uppercase">
                    {t.auditLogs.changesTitle}
                  </h3>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {log.action}
                  </span>
                </div>

                {diffRows.length === 0 ? (
                  <div className="rounded-xl border border-dashed bg-muted/20 px-4 py-6 text-center text-xs text-muted-foreground">
                    {t.auditLogs.noChangesRecorded}
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border">
                    <div className="grid grid-cols-[minmax(100px,0.9fr)_1fr_auto_1fr] items-center gap-2 border-b bg-muted/40 px-3 py-2 text-[11px] font-medium text-muted-foreground">
                      <span>{t.auditLogs.fieldCol}</span>
                      <span>{t.auditLogs.beforeCol}</span>
                      <span className="sr-only">to</span>
                      <span>{t.auditLogs.afterCol}</span>
                    </div>
                    <div className="divide-y">
                      {diffRows.map((row) => {
                        const beforeStr = formatDiffValue(
                          row.key,
                          row.before,
                          t.auditLogs.emptyValue,
                        )
                        const afterStr = formatDiffValue(
                          row.key,
                          row.after,
                          t.auditLogs.emptyValue,
                        )
                        return (
                          <div
                            key={row.key}
                            className={`grid grid-cols-[minmax(100px,0.9fr)_1fr_auto_1fr] items-center gap-2 px-3 py-2.5 text-xs ${
                              row.changed ? "bg-amber-500/[0.04]" : ""
                            }`}
                          >
                            <span className="truncate font-medium text-foreground">
                              {row.label}
                            </span>
                            <span
                              className={`break-words rounded-md px-2 py-1 font-mono text-[11px] ${
                                row.changed
                                  ? "bg-rose-500/10 text-rose-700 dark:text-rose-300"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {beforeStr}
                            </span>
                            <ArrowRight
                              className={`size-3.5 shrink-0 ${
                                row.changed
                                  ? "text-amber-600"
                                  : "text-muted-foreground/40"
                              }`}
                            />
                            <span
                              className={`break-words rounded-md px-2 py-1 font-mono text-[11px] ${
                                row.changed
                                  ? "bg-emerald-500/10 font-medium text-emerald-700 dark:text-emerald-300"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {afterStr}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Raw JSON Snapshots (if before/after/metadata exist) */}
              {(log.before || log.after || log.metadata) && (
                <>
                  <Separator />
                  <details className="group rounded-xl border bg-muted/20">
                    <summary className="cursor-pointer list-none px-3.5 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
                      {t.auditLogs.rawPayloadTitle}
                    </summary>
                    <div className="grid gap-3 border-t p-3.5">
                      {log.before && (
                        <div>
                          <p className="mb-1 text-[11px] font-medium text-rose-600">
                            {t.auditLogs.beforeSnapshot}
                          </p>
                          <pre className="max-h-48 overflow-auto rounded-lg bg-background p-2.5 font-mono text-[11px] text-foreground">
                            {JSON.stringify(log.before, null, 2)}
                          </pre>
                        </div>
                      )}
                      {log.after && (
                        <div>
                          <p className="mb-1 text-[11px] font-medium text-emerald-600">
                            {t.auditLogs.afterSnapshot}
                          </p>
                          <pre className="max-h-48 overflow-auto rounded-lg bg-background p-2.5 font-mono text-[11px] text-foreground">
                            {JSON.stringify(log.after, null, 2)}
                          </pre>
                        </div>
                      )}
                      {log.metadata && (
                        <div>
                          <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                            Metadata
                          </p>
                          <pre className="max-h-48 overflow-auto rounded-lg bg-background p-2.5 font-mono text-[11px] text-foreground">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  </details>
                </>
              )}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
