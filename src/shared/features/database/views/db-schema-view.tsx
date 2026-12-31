"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Code2,
  Copy,
  Database,
  Download,
  GitFork,
  KeyRound,
  Layers,
  Link2,
  ListTree,
  Loader2,
  Network,
  RefreshCw,
  Search,
  ShieldAlert,
  Table2,
  Tag,
  Trash2,
} from "lucide-react"

import {
  AlertDialog,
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
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import {
  databaseService,
  type DatabaseSchemaResponse,
  type TableDomain,
  type TruncateChallengeResponse,
} from "@/src/shared/apis/services/database.service"
import { roleService } from "@/src/shared/apis/services/role.service"
import {
  DOMAIN_STYLES,
  ErDiagramCanvas,
} from "@/src/shared/features/database/components/er-diagram-canvas"
import { buildStaticDatabaseSchema } from "@/src/shared/features/database/data/static-schema"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import {
  getApiErrorMessage,
  getApiErrorStatus,
} from "@/src/shared/utils/api-error"
import tokenStorage, { isAdminToken } from "@/src/shared/utils/token"

type ViewTab = "diagram" | "relations" | "enums"
type DomainFilter = "all" | TableDomain

function generateMermaidEr(schema: DatabaseSchemaResponse, includeLegacy: boolean): string {
  const activeTables = schema.tables.filter(
    (t) => includeLegacy || t.domain !== "legacy",
  )
  const activeNames = new Set(activeTables.map((t) => t.name))
  const lines: string[] = ["erDiagram"]

  for (const rel of schema.relationships) {
    if (!activeNames.has(rel.sourceTable) || !activeNames.has(rel.targetTable)) {
      continue
    }
    const cardinality = rel.nullable ? "|o--o{" : "||--o{"
    lines.push(
      `  ${rel.targetTable} ${cardinality} ${rel.sourceTable} : "${rel.sourceColumn} (${rel.onDelete})"`,
    )
  }

  lines.push("")
  for (const table of activeTables) {
    lines.push(`  ${table.name} {`)
    for (const col of table.columns) {
      const cleanType = col.dataType.replace(/[^a-zA-Z0-9_]/g, "_")
      const keys = [
        col.isPrimaryKey ? "PK" : null,
        col.isForeignKey ? "FK" : null,
        col.isUnique && !col.isPrimaryKey ? "UK" : null,
      ]
        .filter(Boolean)
        .join(",")
      lines.push(`    ${cleanType} ${col.name}${keys ? ` ${keys}` : ""}`)
    }
    lines.push("  }")
  }

  return lines.join("\n")
}

export function DbSchemaView() {
  const { t } = useAppSettings()
  const ds = t.dbSchemaPage
  const rp = t.rolesPage

  const [schema, setSchema] = React.useState<DatabaseSchemaResponse | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [refreshing, setRefreshing] = React.useState(false)
  const [forbidden, setForbidden] = React.useState(false)

  const [activeTab, setActiveTab] = React.useState<ViewTab>("diagram")
  const [domainFilter, setDomainFilter] = React.useState<DomainFilter>("all")
  const [showLegacy, setShowLegacy] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedTableName, setSelectedTableName] = React.useState<string | null>("sales")
  const [focusTrigger, setFocusTrigger] = React.useState<{
    tableName: string
    nonce: number
  } | null>(null)
  const [copiedMermaid, setCopiedMermaid] = React.useState(false)
  const [truncateOpen, setTruncateOpen] = React.useState(false)
  const [truncateChallenge, setTruncateChallenge] =
    React.useState<TruncateChallengeResponse | null>(null)
  const [loadingChallenge, setLoadingChallenge] = React.useState(false)
  const [truncateInput, setTruncateInput] = React.useState("")
  const [truncating, setTruncating] = React.useState(false)

  const loadSchema = React.useCallback(async () => {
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

    try {
      const liveData = await databaseService.getSchema()
      setSchema(liveData)
    } catch (error) {
      if (getApiErrorStatus(error) === 403) {
        setForbidden(true)
        return
      }
      // Graceful fallback to the accurate Drizzle schema snapshot
      setSchema(buildStaticDatabaseSchema())
      toast.add({
        type: "info",
        title: ds.snapshotBadge,
        description: ds.loadErrorTitle,
      })
    }
  }, [ds.loadErrorTitle, ds.snapshotBadge])

  React.useEffect(() => {
    let cancelled = false
    const run = async () => {
      try {
        await loadSchema()
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [loadSchema])

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await loadSchema()
    } finally {
      setRefreshing(false)
    }
  }

  const domainLabels: Record<TableDomain, string> = React.useMemo(
    () => ({
      sales: ds.domainSales,
      catalog: ds.domainCatalog,
      procurement: ds.domainProcurement,
      system: ds.domainSystem,
      legacy: ds.domainLegacy,
    }),
    [
      ds.domainCatalog,
      ds.domainLegacy,
      ds.domainProcurement,
      ds.domainSales,
      ds.domainSystem,
    ],
  )

  const filteredTables = React.useMemo(() => {
    if (!schema) return []
    const q = searchQuery.trim().toLowerCase()
    return schema.tables.filter((table) => {
      if (!showLegacy && domainFilter !== "legacy" && table.domain === "legacy") {
        return false
      }
      if (domainFilter !== "all" && table.domain !== domainFilter) {
        return false
      }
      if (!q) return true
      if (table.name.toLowerCase().includes(q)) return true
      return table.columns.some(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.dataType.toLowerCase().includes(q),
      )
    })
  }, [domainFilter, schema, searchQuery, showLegacy])

  const visibleTableNames = React.useMemo(
    () => new Set(filteredTables.map((t) => t.name)),
    [filteredTables],
  )

  const filteredRelationships = React.useMemo(() => {
    if (!schema) return []
    const q = searchQuery.trim().toLowerCase()
    return schema.relationships.filter((rel) => {
      if (
        !visibleTableNames.has(rel.sourceTable) &&
        !visibleTableNames.has(rel.targetTable)
      ) {
        return false
      }
      if (!q) return true
      return (
        rel.sourceTable.toLowerCase().includes(q) ||
        rel.sourceColumn.toLowerCase().includes(q) ||
        rel.targetTable.toLowerCase().includes(q) ||
        rel.targetColumn.toLowerCase().includes(q) ||
        rel.constraintName.toLowerCase().includes(q)
      )
    })
  }, [schema, searchQuery, visibleTableNames])

  const selectedTable = React.useMemo(() => {
    if (!schema || !selectedTableName) return null
    return schema.tables.find((t) => t.name === selectedTableName) ?? null
  }, [schema, selectedTableName])

  const selectedOutgoing = React.useMemo(() => {
    if (!schema || !selectedTable) return []
    return schema.relationships.filter(
      (r) => r.sourceTable === selectedTable.name,
    )
  }, [schema, selectedTable])

  const selectedIncoming = React.useMemo(() => {
    if (!schema || !selectedTable) return []
    return schema.relationships.filter(
      (r) => r.targetTable === selectedTable.name,
    )
  }, [schema, selectedTable])

  const handleJumpToTable = (tableName: string) => {
    const target = schema?.tables.find((t) => t.name === tableName)
    if (target?.domain === "legacy" && !showLegacy) {
      setShowLegacy(true)
    }
    if (domainFilter !== "all" && target && target.domain !== domainFilter) {
      setDomainFilter("all")
    }
    setSelectedTableName(tableName)
    setActiveTab("diagram")
    setFocusTrigger({ tableName, nonce: Date.now() })
  }

  const handleCopyMermaid = async () => {
    if (!schema) return
    const text = generateMermaidEr(schema, showLegacy)
    try {
      await navigator.clipboard.writeText(text)
      setCopiedMermaid(true)
      toast.add({
        type: "success",
        title: ds.copiedMermaidTitle,
        description: ds.copiedMermaidDesc,
      })
      window.setTimeout(() => setCopiedMermaid(false), 2000)
    } catch {
      toast.add({
        type: "error",
        title: "Copy failed",
        description: "Clipboard permission was denied.",
      })
    }
  }

  const handleExportJson = () => {
    if (!schema) return
    const blob = new Blob([JSON.stringify(schema, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `pos-api-schema-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const fetchTruncateChallenge = React.useCallback(async () => {
    setLoadingChallenge(true)
    setTruncateInput("")
    try {
      const challenge = await databaseService.requestTruncateChallenge()
      setTruncateChallenge(challenge)
    } catch (error) {
      setTruncateChallenge(null)
      toast.add({
        type: "error",
        title: ds.truncateErrorTitle,
        description: getApiErrorMessage(error),
      })
    } finally {
      setLoadingChallenge(false)
    }
  }, [ds.truncateErrorTitle])

  const handleOpenTruncate = () => {
    setTruncateOpen(true)
    void fetchTruncateChallenge()
  }

  const isTruncateCodeMatched =
    Boolean(truncateChallenge?.confirmationCode) &&
    truncateInput.trim().toUpperCase() ===
      truncateChallenge?.confirmationCode.toUpperCase()

  const handleConfirmTruncate = async () => {
    if (!truncateChallenge || !isTruncateCodeMatched || truncating) return
    setTruncating(true)
    try {
      const result = await databaseService.truncateAllData({
        challengeId: truncateChallenge.challengeId,
        confirmationCode: truncateInput.trim().toUpperCase(),
      })
      toast.add({
        type: "success",
        title: ds.truncateSuccessTitle,
        description: ds.truncateSuccessDesc.replace(
          "{tables}",
          String(result.truncatedTables.length),
        ),
      })
      setTruncateOpen(false)
      setTruncateChallenge(null)
      setTruncateInput("")
      await loadSchema()
    } catch (error) {
      toast.add({
        type: "error",
        title: ds.truncateErrorTitle,
        description: getApiErrorMessage(error),
      })
    } finally {
      setTruncating(false)
    }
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
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {ds.title}
            </h1>
            {schema && (
              <Badge
                variant="secondary"
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  schema.source === "live"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                }`}
              >
                <span
                  className={`mr-1.5 inline-block size-1.5 rounded-full ${
                    schema.source === "live" ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                {schema.source === "live" ? ds.liveBadge : ds.snapshotBadge}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="font-medium text-foreground/80">
              {ds.breadcrumbParent}
            </span>
            <span aria-hidden="true" className="text-muted-foreground/60">
              •
            </span>
            <span>{ds.breadcrumbCurrent}</span>
            {schema && (
              <>
                <span aria-hidden="true" className="text-muted-foreground/60">
                  •
                </span>
                <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                  {schema.databaseName}
                </code>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleCopyMermaid()}
            disabled={!schema}
            className="h-9 gap-1.5 text-xs"
          >
            {copiedMermaid ? (
              <Check className="size-3.5 text-emerald-600" />
            ) : (
              <Copy className="size-3.5" />
            )}
            <span>{ds.copyMermaid}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportJson}
            disabled={!schema}
            className="h-9 gap-1.5 text-xs"
          >
            <Download className="size-3.5" />
            <span>{ds.exportJson}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void handleRefresh()}
            disabled={loading || refreshing}
            className="h-9 gap-1.5 text-xs"
          >
            <RefreshCw
              className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>{ds.refresh}</span>
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={handleOpenTruncate}
            disabled={loading}
            className="h-9 gap-1.5 text-xs"
          >
            <Trash2 className="size-3.5" />
            <span>{ds.truncateButton}</span>
          </Button>
        </div>
      </div>

      <p className="text-sm text-muted-foreground">{ds.subtitle}</p>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <Card key={i} className="p-4 shadow-xs">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="mt-2 h-7 w-14" />
              </Card>
            ))
          : [
              {
                label: ds.statTables,
                value: schema?.tableCount ?? 0,
                icon: Table2,
                color: "text-blue-600 bg-blue-500/10",
              },
              {
                label: ds.statRelations,
                value: schema?.relationshipCount ?? 0,
                icon: GitFork,
                color: "text-emerald-600 bg-emerald-500/10",
              },
              {
                label: ds.statColumns,
                value: schema?.columnCount ?? 0,
                icon: Layers,
                color: "text-violet-600 bg-violet-500/10",
              },
              {
                label: ds.statEnums,
                value: schema?.enumCount ?? 0,
                icon: Tag,
                color: "text-amber-600 bg-amber-500/10",
              },
              {
                label: ds.statRows,
                value:
                  schema?.source === "live"
                    ? schema.totalRows.toLocaleString()
                    : "—",
                icon: Database,
                color: "text-rose-600 bg-rose-500/10",
              },
            ].map((stat) => {
              const Icon = stat.icon
              return (
                <Card
                  key={stat.label}
                  className="flex flex-row items-center justify-between gap-3 rounded-xl border p-4 shadow-xs"
                >
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">
                      {stat.label}
                    </p>
                    <p className="mt-1 text-xl font-bold tracking-tight text-foreground tabular-nums">
                      {stat.value}
                    </p>
                  </div>
                  <div
                    className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${stat.color}`}
                  >
                    <Icon className="size-4" />
                  </div>
                </Card>
              )
            })}
      </div>

      {/* Controls Bar: Tabs + Search + Domain Filters + Legacy Toggle */}
      <Card className="flex flex-col gap-3 rounded-xl border p-3.5 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* View Tabs */}
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1">
            {(
              [
                { id: "diagram", label: ds.tabDiagram, icon: Network },
                { id: "relations", label: ds.tabRelations, icon: ListTree },
                { id: "enums", label: ds.tabEnums, icon: Code2 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <Button
                  key={tab.id}
                  type="button"
                  variant={active ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-8 gap-1.5 rounded-md px-3 text-xs ${
                    active
                      ? "bg-background text-foreground shadow-xs hover:bg-background"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span>{tab.label}</span>
                </Button>
              )
            })}
          </div>

          {/* Search & Legacy Switch */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1 sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={ds.searchPlaceholder}
                className="h-9 pl-8 text-xs"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
              <Switch
                checked={showLegacy}
                onCheckedChange={(checked) => setShowLegacy(Boolean(checked))}
              />
              <span>{ds.showLegacy}</span>
            </label>
          </div>
        </div>

        {/* Domain Filter Pills */}
        {activeTab !== "enums" && (
          <div className="flex flex-wrap items-center gap-1.5 border-t pt-2.5">
            {(
              [
                { id: "all", label: ds.domainAll },
                { id: "sales", label: ds.domainSales },
                { id: "catalog", label: ds.domainCatalog },
                { id: "procurement", label: ds.domainProcurement },
                { id: "system", label: ds.domainSystem },
                ...(showLegacy
                  ? [{ id: "legacy" as const, label: ds.domainLegacy }]
                  : []),
              ] as { id: DomainFilter; label: string }[]
            ).map((pill) => {
              const active = domainFilter === pill.id
              const dotClass =
                pill.id === "all" ? "bg-foreground/60" : DOMAIN_STYLES[pill.id].dot
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setDomainFilter(pill.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      active ? "bg-white" : dotClass
                    }`}
                  />
                  <span>{pill.label}</span>
                </button>
              )
            })}
          </div>
        )}
      </Card>

      {/* Main Content Area */}
      {loading ? (
        <Skeleton className="h-[680px] w-full rounded-xl" />
      ) : activeTab === "diagram" ? (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1fr_340px]">
          <ErDiagramCanvas
            tables={filteredTables}
            relationships={schema?.relationships ?? []}
            selectedTable={selectedTableName}
            onSelectTable={setSelectedTableName}
            focusTrigger={focusTrigger}
            showRowCounts={schema?.source === "live"}
            labels={{
              zoomIn: ds.zoomIn,
              zoomOut: ds.zoomOut,
              fitView: ds.fitView,
              resetLayout: ds.resetLayout,
              compactCards: ds.compactCards,
              dragHint: ds.dragHint,
              rowsLabel: ds.rowsLabel,
            }}
          />

          {/* Right Table Inspector */}
          <Card className="flex max-h-[680px] flex-col overflow-hidden rounded-xl border py-0 shadow-xs">
            {!selectedTable ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
                <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Table2 className="size-5" />
                </div>
                <p className="text-sm font-semibold text-foreground">
                  {ds.inspectorEmptyTitle}
                </p>
                <p className="text-xs text-muted-foreground">
                  {ds.inspectorEmptyDesc}
                </p>
              </div>
            ) : (
              <>
                <div
                  className={`flex items-center justify-between gap-2 border-b px-4 py-3 ${DOMAIN_STYLES[selectedTable.domain].headerBg}`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`size-2 shrink-0 rounded-full ${DOMAIN_STYLES[selectedTable.domain].dot}`}
                      />
                      <h2 className="truncate font-mono text-sm font-bold">
                        {selectedTable.name}
                      </h2>
                    </div>
                    <p className="mt-0.5 text-[11px] opacity-80">
                      {domainLabels[selectedTable.domain]}
                      {schema?.source === "live"
                        ? ` · ${selectedTable.rowCount.toLocaleString()} ${ds.rowsLabel}`
                        : ""}
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className="shrink-0 bg-background/80 font-mono text-[11px] text-foreground"
                  >
                    {selectedTable.columns.length} cols
                  </Badge>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto p-4">
                  {/* Outgoing FKs */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      {ds.outgoingTitle} ({selectedOutgoing.length})
                    </h3>
                    {selectedOutgoing.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {ds.noRelations}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedOutgoing.map((rel) => (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => handleJumpToTable(rel.targetTable)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg border bg-muted/30 px-2.5 py-2 text-left text-xs transition-colors hover:border-blue-500/50 hover:bg-blue-500/5"
                          >
                            <div className="flex min-w-0 items-center gap-1.5 font-mono">
                              <span className="truncate text-foreground">
                                {rel.sourceColumn}
                              </span>
                              <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
                              <span className="truncate font-semibold text-blue-600 dark:text-blue-400">
                                {rel.targetTable}.{rel.targetColumn}
                              </span>
                            </div>
                            <Badge
                              variant="outline"
                              className="h-5 shrink-0 px-1.5 font-mono text-[10px]"
                            >
                              {rel.onDelete}
                            </Badge>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Incoming FKs */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      {ds.incomingTitle} ({selectedIncoming.length})
                    </h3>
                    {selectedIncoming.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {ds.noRelations}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedIncoming.map((rel) => (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => handleJumpToTable(rel.sourceTable)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg border bg-muted/30 px-2.5 py-2 text-left text-xs transition-colors hover:border-emerald-500/50 hover:bg-emerald-500/5"
                          >
                            <div className="flex min-w-0 items-center gap-1.5 font-mono">
                              <span className="truncate font-semibold text-emerald-600 dark:text-emerald-400">
                                {rel.sourceTable}.{rel.sourceColumn}
                              </span>
                            </div>
                            <Badge
                              variant="outline"
                              className="h-5 shrink-0 px-1.5 font-mono text-[10px]"
                            >
                              {rel.onDelete}
                            </Badge>
                          </button>
                        ))}
                      </div>
                    )}
                  </section>

                  {/* Columns */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      {ds.columnsTitle} ({selectedTable.columns.length})
                    </h3>
                    <div className="divide-y rounded-lg border">
                      {selectedTable.columns.map((col) => (
                        <div
                          key={col.name}
                          className="flex items-start justify-between gap-2 px-2.5 py-2 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              {col.isPrimaryKey && (
                                <KeyRound className="size-3 shrink-0 text-amber-500" />
                              )}
                              {col.isForeignKey && (
                                <Link2 className="size-3 shrink-0 text-blue-500" />
                              )}
                              <span className="truncate font-mono font-medium text-foreground">
                                {col.name}
                              </span>
                              {col.isUnique && !col.isPrimaryKey && (
                                <Badge
                                  variant="secondary"
                                  className="h-4 px-1 text-[9px]"
                                >
                                  UQ
                                </Badge>
                              )}
                            </div>
                            {col.defaultValue && (
                              <p className="truncate font-mono text-[10px] text-muted-foreground">
                                default: {col.defaultValue}
                              </p>
                            )}
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {col.dataType}
                            </p>
                            <p className="text-[10px] text-muted-foreground/75">
                              {col.nullable ? "NULL" : "NOT NULL"}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Indexes */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      {ds.indexesTitle} ({selectedTable.indexes.length})
                    </h3>
                    {selectedTable.indexes.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {ds.noIndexes}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {selectedTable.indexes.map((idx) => (
                          <div
                            key={idx.name}
                            className="rounded-lg border bg-muted/20 px-2.5 py-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-mono text-[11px] font-semibold text-foreground">
                                {idx.name}
                              </span>
                              {idx.isPrimary ? (
                                <Badge className="h-4 bg-amber-500/15 px-1.5 text-[9px] text-amber-700 dark:text-amber-300">
                                  PK
                                </Badge>
                              ) : idx.isUnique ? (
                                <Badge className="h-4 bg-blue-500/15 px-1.5 text-[9px] text-blue-700 dark:text-blue-300">
                                  UNIQUE
                                </Badge>
                              ) : null}
                            </div>
                            <p className="mt-0.5 break-all font-mono text-[10px] text-muted-foreground">
                              {idx.definition}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </>
            )}
          </Card>
        </div>
      ) : activeTab === "relations" ? (
        /* Foreign Key Relationships Table */
        <Card className="overflow-hidden rounded-xl border py-0 shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-muted/40 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3">{ds.sourceCol}</th>
                  <th className="px-4 py-3">{ds.targetCol}</th>
                  <th className="px-4 py-3">{ds.cardinalityCol}</th>
                  <th className="px-4 py-3">{ds.onDeleteCol}</th>
                  <th className="px-4 py-3">{ds.constraintCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filteredRelationships.map((rel) => (
                  <tr
                    key={rel.id}
                    className="transition-colors hover:bg-muted/25"
                  >
                    <td className="px-4 py-2.5 font-mono">
                      <button
                        type="button"
                        onClick={() => handleJumpToTable(rel.sourceTable)}
                        className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {rel.sourceTable}
                      </button>
                      <span className="text-muted-foreground">
                        .{rel.sourceColumn}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono">
                      <button
                        type="button"
                        onClick={() => handleJumpToTable(rel.targetTable)}
                        className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                      >
                        {rel.targetTable}
                      </button>
                      <span className="text-muted-foreground">
                        .{rel.targetColumn}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant="secondary"
                        className="font-mono text-[10px]"
                      >
                        {rel.nullable ? ds.nullableLabel : ds.requiredLabel}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge
                        variant="outline"
                        className={`font-mono text-[10px] ${
                          rel.onDelete === "CASCADE"
                            ? "border-rose-500/40 text-rose-600 dark:text-rose-400"
                            : rel.onDelete === "RESTRICT"
                              ? "border-amber-500/40 text-amber-600 dark:text-amber-400"
                              : "border-blue-500/40 text-blue-600 dark:text-blue-400"
                        }`}
                      >
                        {rel.onDelete}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                      {rel.constraintName}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        /* PostgreSQL Enums Grid */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(schema?.enums ?? []).map((pgEnum) => (
            <Card
              key={pgEnum.name}
              className="gap-3 rounded-xl border p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
                    <Tag className="size-4" />
                  </div>
                  <span className="font-mono text-sm font-bold text-foreground">
                    {pgEnum.name}
                  </span>
                </div>
                <Badge variant="secondary" className="font-mono text-[10px]">
                  {pgEnum.values.length}
                </Badge>
              </div>
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {ds.enumValuesLabel}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {pgEnum.values.map((val) => (
                    <Badge
                      key={val}
                      variant="outline"
                      className="rounded-md font-mono text-[11px]"
                    >
                      {val}
                    </Badge>
                  ))}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Developer-only Truncate All Data Confirmation Dialog */}
      <AlertDialog
        open={truncateOpen}
        onOpenChange={(open) => {
          if (truncating) return
          setTruncateOpen(open)
          if (!open) {
            setTruncateInput("")
            setTruncateChallenge(null)
          }
        }}
      >
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-500/15">
                <AlertTriangle className="size-5" />
              </div>
              <AlertDialogTitle className="text-base font-bold text-foreground">
                {ds.truncateDialogTitle}
              </AlertDialogTitle>
            </div>
            <AlertDialogDescription className="pt-1 text-xs leading-relaxed">
              {ds.truncateDialogDesc}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-3 py-1">
            {truncateChallenge && (
              <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3">
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {ds.truncatePreservedLabel}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {truncateChallenge.preservedTables.map((item) => (
                    <Badge
                      key={item}
                      variant="secondary"
                      className="bg-background/80 font-mono text-[10px]"
                    >
                      {item}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 rounded-lg border border-rose-500/30 bg-rose-500/5 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-foreground">
                  {ds.truncateCodePrompt}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void fetchTruncateChallenge()}
                  disabled={loadingChallenge || truncating}
                  className="h-7 gap-1 px-2 text-[11px]"
                >
                  <RefreshCw
                    className={`size-3 ${loadingChallenge ? "animate-spin" : ""}`}
                  />
                  <span>{ds.truncateRegenerateCode}</span>
                </Button>
              </div>

              <div className="flex items-center justify-center rounded-md border border-dashed border-rose-500/40 bg-background px-4 py-2.5 select-none">
                {loadingChallenge ? (
                  <Skeleton className="h-6 w-40" />
                ) : (
                  <code className="font-mono text-lg font-bold tracking-[0.18em] text-rose-600 dark:text-rose-400">
                    {truncateChallenge?.confirmationCode ?? "—"}
                  </code>
                )}
              </div>

              <Input
                value={truncateInput}
                onChange={(e) => setTruncateInput(e.target.value)}
                placeholder={ds.truncateCodePlaceholder}
                disabled={loadingChallenge || !truncateChallenge || truncating}
                autoComplete="off"
                spellCheck={false}
                className="h-9 bg-background font-mono text-sm tracking-wider uppercase"
              />
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={truncating}>
              {ds.truncateCancelButton}
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void handleConfirmTruncate()}
              disabled={!isTruncateCodeMatched || truncating}
              className="gap-1.5"
            >
              {truncating ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Trash2 className="size-4" />
              )}
              <span>
                {truncating
                  ? ds.truncateWorkingButton
                  : ds.truncateConfirmButton}
              </span>
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
