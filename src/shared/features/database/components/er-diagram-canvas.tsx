"use client"

import * as React from "react"
import {
  KeyRound,
  Link2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Rows3,
  ZoomIn,
  ZoomOut,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type {
  DbRelationshipSchema,
  DbTableSchema,
  TableDomain,
} from "@/src/shared/apis/services/database.service"

export const DOMAIN_STYLES: Record<
  TableDomain,
  {
    headerBg: string
    border: string
    badge: string
    stroke: string
    dot: string
  }
> = {
  sales: {
    headerBg: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-500/35",
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    stroke: "#10b981",
    dot: "bg-emerald-500",
  },
  catalog: {
    headerBg: "bg-blue-500/12 text-blue-700 dark:text-blue-300",
    border: "border-blue-500/35",
    badge: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
    stroke: "#3b82f6",
    dot: "bg-blue-500",
  },
  procurement: {
    headerBg: "bg-amber-500/12 text-amber-700 dark:text-amber-300",
    border: "border-amber-500/35",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
    stroke: "#f59e0b",
    dot: "bg-amber-500",
  },
  system: {
    headerBg: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
    border: "border-violet-500/35",
    badge: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
    stroke: "#8b5cf6",
    dot: "bg-violet-500",
  },
  legacy: {
    headerBg: "bg-slate-500/12 text-slate-700 dark:text-slate-300",
    border: "border-slate-500/35",
    badge: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
    stroke: "#64748b",
    dot: "bg-slate-500",
  },
}

const CARD_WIDTH = 264
const HEADER_HEIGHT = 44
const ROW_HEIGHT = 26
const CARD_PADDING_BOTTOM = 8

// Hand-tuned clean initial coordinates for known pos-api tables
const PRESET_POSITIONS: Record<string, { x: number; y: number }> = {
  // Sales & POS (left-top)
  customers: { x: 40, y: 40 },
  sales: { x: 370, y: 40 },
  sale_lines: { x: 700, y: 40 },
  held_sales: { x: 370, y: 500 },
  customer_debt_ledger: { x: 40, y: 460 },

  // Catalog & Units (right-top)
  items: { x: 1060, y: 40 },
  item_units: { x: 1060, y: 460 },
  categories: { x: 1390, y: 40 },
  units: { x: 1390, y: 260 },
  unit_presets: { x: 1390, y: 490 },

  // Auth & System (left-bottom)
  employees: { x: 370, y: 840 },
  refresh_tokens: { x: 40, y: 840 },
  audit_logs: { x: 40, y: 1050 },
  role_permissions: { x: 370, y: 1320 },
  store_settings: { x: 700, y: 1320 },

  // Procurement (center-bottom / right-bottom)
  suppliers: { x: 1390, y: 820 },
  receivings: { x: 700, y: 840 },
  receiving_lines: { x: 1060, y: 840 },
  supplier_item_codes: { x: 1390, y: 1180 },

  // Legacy (far right column)
  users: { x: 1760, y: 40 },
  products: { x: 1760, y: 310 },
  orders: { x: 1760, y: 680 },
  order_items: { x: 1760, y: 1120 },
  inventory_movements: { x: 2090, y: 310 },
}

export interface NodePosition {
  x: number
  y: number
}

function getVisibleColumns(table: DbTableSchema, compact: boolean) {
  if (!compact) return table.columns
  const keyCols = table.columns.filter(
    (c) => c.isPrimaryKey || c.isForeignKey || c.isUnique,
  )
  return keyCols.length > 0 ? keyCols : table.columns.slice(0, 4)
}

function getCardHeight(table: DbTableSchema, compact: boolean): number {
  const cols = getVisibleColumns(table, compact)
  const extraFooter = compact && cols.length < table.columns.length ? 22 : 0
  return HEADER_HEIGHT + cols.length * ROW_HEIGHT + CARD_PADDING_BOTTOM + extraFooter
}

function buildInitialPositions(
  tables: DbTableSchema[],
): Record<string, NodePosition> {
  const positions: Record<string, NodePosition> = {}
  let fallbackIndex = 0
  for (const table of tables) {
    if (PRESET_POSITIONS[table.name]) {
      positions[table.name] = { ...PRESET_POSITIONS[table.name] }
    } else {
      const col = fallbackIndex % 4
      const row = Math.floor(fallbackIndex / 4)
      positions[table.name] = {
        x: 40 + col * 330,
        y: 1620 + row * 360,
      }
      fallbackIndex += 1
    }
  }
  return positions
}

interface ErDiagramCanvasProps {
  tables: DbTableSchema[]
  relationships: DbRelationshipSchema[]
  selectedTable: string | null
  onSelectTable: (tableName: string | null) => void
  focusTrigger: { tableName: string; nonce: number } | null
  showRowCounts: boolean
  labels: {
    zoomIn: string
    zoomOut: string
    fitView: string
    resetLayout: string
    compactCards: string
    dragHint: string
    rowsLabel: string
  }
}

export function ErDiagramCanvas({
  tables,
  relationships,
  selectedTable,
  onSelectTable,
  focusTrigger,
  showRowCounts,
  labels,
}: ErDiagramCanvasProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const [positions, setPositions] = React.useState<Record<string, NodePosition>>(
    () => buildInitialPositions(tables),
  )
  const [compact, setCompact] = React.useState(false)
  const [scale, setScale] = React.useState(0.72)
  const [pan, setPan] = React.useState({ x: 24, y: 24 })
  const [hoveredTable, setHoveredTable] = React.useState<string | null>(null)
  const [hoveredEdgeId, setHoveredEdgeId] = React.useState<string | null>(null)

  const panDragRef = React.useRef<{
    startX: number
    startY: number
    originX: number
    originY: number
  } | null>(null)

  const nodeDragRef = React.useRef<{
    tableName: string
    startX: number
    startY: number
    originX: number
    originY: number
    moved: boolean
  } | null>(null)

  // Ensure newly visible tables always have a position
  React.useEffect(() => {
    setPositions((prev) => {
      let changed = false
      const next = { ...prev }
      const defaults = buildInitialPositions(tables)
      for (const table of tables) {
        if (!next[table.name]) {
          next[table.name] = defaults[table.name]
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [tables])

  const tableMap = React.useMemo(
    () => new Map(tables.map((t) => [t.name, t])),
    [tables],
  )

  const visibleRelationships = React.useMemo(
    () =>
      relationships.filter(
        (rel) => tableMap.has(rel.sourceTable) && tableMap.has(rel.targetTable),
      ),
    [relationships, tableMap],
  )

  const activeTable = hoveredTable ?? selectedTable

  const connectedTables = React.useMemo(() => {
    const set = new Set<string>()
    if (!activeTable) return set
    set.add(activeTable)
    for (const rel of visibleRelationships) {
      if (rel.sourceTable === activeTable) set.add(rel.targetTable)
      if (rel.targetTable === activeTable) set.add(rel.sourceTable)
    }
    return set
  }, [activeTable, visibleRelationships])

  const handleFitView = React.useCallback(
    (customPositions?: Record<string, NodePosition>) => {
      const container = containerRef.current
      if (!container || tables.length === 0) return
      const posMap = customPositions ?? positions
      let minX = Infinity
      let minY = Infinity
      let maxX = -Infinity
      let maxY = -Infinity
      for (const table of tables) {
        const p = posMap[table.name]
        if (!p) continue
        const h = getCardHeight(table, compact)
        minX = Math.min(minX, p.x)
        minY = Math.min(minY, p.y)
        maxX = Math.max(maxX, p.x + CARD_WIDTH)
        maxY = Math.max(maxY, p.y + h)
      }
      if (!Number.isFinite(minX)) return
      const contentW = Math.max(maxX - minX, 300)
      const contentH = Math.max(maxY - minY, 300)
      const rect = container.getBoundingClientRect()
      const pad = 48
      const nextScale = Math.min(
        Math.max(
          Math.min((rect.width - pad * 2) / contentW, (rect.height - pad * 2) / contentH),
          0.32,
        ),
        1.15,
      )
      const nextX = (rect.width - contentW * nextScale) / 2 - minX * nextScale
      const nextY = (rect.height - contentH * nextScale) / 2 - minY * nextScale
      setScale(Number(nextScale.toFixed(2)))
      setPan({ x: Math.round(nextX), y: Math.round(nextY) })
    },
    [compact, positions, tables],
  )

  // Fit on initial mount / when visible table count changes significantly
  const didInitialFitRef = React.useRef(false)
  React.useEffect(() => {
    if (!didInitialFitRef.current && tables.length > 0) {
      didInitialFitRef.current = true
      const timer = window.setTimeout(() => handleFitView(), 40)
      return () => window.clearTimeout(timer)
    }
  }, [handleFitView, tables.length])

  // Focus a specific table when triggered from the Inspector
  React.useEffect(() => {
    if (!focusTrigger) return
    const container = containerRef.current
    const table = tableMap.get(focusTrigger.tableName)
    const pos = positions[focusTrigger.tableName]
    if (!container || !table || !pos) return
    const rect = container.getBoundingClientRect()
    const targetScale = Math.max(scale, 0.85)
    const cardH = getCardHeight(table, compact)
    const cx = pos.x + CARD_WIDTH / 2
    const cy = pos.y + cardH / 2
    setScale(targetScale)
    setPan({
      x: Math.round(rect.width / 2 - cx * targetScale),
      y: Math.round(rect.height / 2 - cy * targetScale),
    })
  }, [focusTrigger]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleResetLayout = () => {
    const fresh = buildInitialPositions(tables)
    setPositions(fresh)
    window.setTimeout(() => handleFitView(fresh), 20)
  }

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const target = e.target as HTMLElement
    if (target.closest("[data-er-card='true']")) return
    e.currentTarget.setPointerCapture(e.pointerId)
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    }
  }

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (nodeDragRef.current) {
      const drag = nodeDragRef.current
      const dx = (e.clientX - drag.startX) / scale
      const dy = (e.clientY - drag.startY) / scale
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
        drag.moved = true
      }
      setPositions((prev) => ({
        ...prev,
        [drag.tableName]: {
          x: Math.round(drag.originX + dx),
          y: Math.round(drag.originY + dy),
        },
      }))
      return
    }
    if (panDragRef.current) {
      const drag = panDragRef.current
      setPan({
        x: Math.round(drag.originX + (e.clientX - drag.startX)),
        y: Math.round(drag.originY + (e.clientY - drag.startY)),
      })
    }
  }

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (nodeDragRef.current) {
      const { tableName, moved } = nodeDragRef.current
      nodeDragRef.current = null
      if (!moved) {
        onSelectTable(selectedTable === tableName ? null : tableName)
      }
      return
    }
    if (panDragRef.current) {
      const moved =
        Math.abs(e.clientX - panDragRef.current.startX) > 3 ||
        Math.abs(e.clientY - panDragRef.current.startY) > 3
      panDragRef.current = null
      if (!moved) {
        onSelectTable(null)
      }
    }
  }

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault()
    const delta = e.deltaY < 0 ? 0.08 : -0.08
    setScale((prev) => Number(Math.min(Math.max(prev + delta, 0.3), 1.6).toFixed(2)))
  }

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    tableName: string,
  ) => {
    if (e.button !== 0) return
    e.stopPropagation()
    const pos = positions[tableName] ?? { x: 0, y: 0 }
    nodeDragRef.current = {
      tableName,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    }
  }

  const getColumnAnchorY = (tableName: string, colName: string): number => {
    const table = tableMap.get(tableName)
    const pos = positions[tableName]
    if (!table || !pos) return 0
    const cols = getVisibleColumns(table, compact)
    const idx = cols.findIndex((c) => c.name === colName)
    if (idx === -1) return pos.y + HEADER_HEIGHT / 2
    return pos.y + HEADER_HEIGHT + idx * ROW_HEIGHT + ROW_HEIGHT / 2
  }

  return (
    <div className="relative flex h-[680px] w-full flex-col overflow-hidden rounded-xl border bg-muted/20">
      {/* Floating Toolbar */}
      <div className="pointer-events-none absolute top-3 right-3 left-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto hidden items-center gap-2 rounded-lg border bg-background/90 px-3 py-1.5 text-[11px] text-muted-foreground shadow-xs backdrop-blur sm:flex">
          <span>{labels.dragHint}</span>
        </div>

        <div className="pointer-events-auto ml-auto flex items-center gap-1 rounded-lg border bg-background/95 p-1 shadow-xs backdrop-blur">
          <Button
            type="button"
            variant={compact ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setCompact((v) => !v)}
            className="h-7 gap-1.5 px-2 text-xs"
            title={labels.compactCards}
          >
            <Rows3 className="size-3.5" />
            <span className="hidden md:inline">{labels.compactCards}</span>
          </Button>
          <div className="mx-0.5 h-4 w-px bg-border" />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() =>
              setScale((s) => Number(Math.max(s - 0.12, 0.3).toFixed(2)))
            }
            className="size-7"
            title={labels.zoomOut}
          >
            <ZoomOut className="size-3.5" />
          </Button>
          <span className="w-11 text-center font-mono text-[11px] font-semibold text-muted-foreground tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() =>
              setScale((s) => Number(Math.min(s + 0.12, 1.6).toFixed(2)))
            }
            className="size-7"
            title={labels.zoomIn}
          >
            <ZoomIn className="size-3.5" />
          </Button>
          <div className="mx-0.5 h-4 w-px bg-border" />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => handleFitView()}
            className="size-7"
            title={labels.fitView}
          >
            <Maximize2 className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleResetLayout}
            className="size-7"
            title={labels.resetLayout}
          >
            <RotateCcw className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Interactive Pan/Zoom Surface */}
      <div
        ref={containerRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onWheel={handleWheel}
        className="relative flex-1 cursor-grab touch-none overflow-hidden select-none active:cursor-grabbing"
        style={{
          backgroundImage:
            "radial-gradient(circle, color-mix(in oklab, var(--muted-foreground) 22%, transparent) 1px, transparent 1px)",
          backgroundSize: `${Math.round(24 * scale)}px ${Math.round(24 * scale)}px`,
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          }}
        >
          {/* SVG Relationship Lines Layer */}
          <svg
            width={4000}
            height={3000}
            className="pointer-events-none absolute top-0 left-0 overflow-visible"
          >
            <defs>
              <marker
                id="er-arrow-muted"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="currentColor" opacity="0.55" />
              </marker>
            </defs>

            {visibleRelationships.map((rel) => {
              const srcPos = positions[rel.sourceTable]
              const tgtPos = positions[rel.targetTable]
              if (!srcPos || !tgtPos) return null

              const srcY = getColumnAnchorY(rel.sourceTable, rel.sourceColumn)
              const tgtY = getColumnAnchorY(rel.targetTable, rel.targetColumn)

              const srcCenterX = srcPos.x + CARD_WIDTH / 2
              const tgtCenterX = tgtPos.x + CARD_WIDTH / 2
              const goRight = tgtCenterX >= srcCenterX

              const x1 = goRight ? srcPos.x + CARD_WIDTH : srcPos.x
              const x2 = goRight ? tgtPos.x : tgtPos.x + CARD_WIDTH

              const dx = Math.max(Math.abs(x2 - x1) * 0.45, 56)
              const c1x = goRight ? x1 + dx : x1 - dx
              const c2x = goRight ? x2 - dx : x2 + dx

              const pathD = `M ${x1} ${srcY} C ${c1x} ${srcY}, ${c2x} ${tgtY}, ${x2} ${tgtY}`

              const isHighlighted =
                hoveredEdgeId === rel.id ||
                (activeTable !== null &&
                  (rel.sourceTable === activeTable ||
                    rel.targetTable === activeTable))
              const isDimmed = activeTable !== null && !isHighlighted

              const srcTable = tableMap.get(rel.sourceTable)
              const strokeColor = isHighlighted
                ? DOMAIN_STYLES[srcTable?.domain ?? "system"].stroke
                : "var(--muted-foreground)"

              const midX = (x1 + x2) / 2
              const midY = (srcY + tgtY) / 2

              return (
                <g key={rel.id}>
                  {/* Invisible wide hit path for hover */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14}
                    className="pointer-events-auto cursor-pointer"
                    onMouseEnter={() => setHoveredEdgeId(rel.id)}
                    onMouseLeave={() => setHoveredEdgeId(null)}
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectTable(rel.sourceTable)
                    }}
                  />
                  {/* Visible Bezier edge */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isHighlighted ? 2.4 : 1.4}
                    strokeDasharray={rel.nullable ? "6 4" : undefined}
                    opacity={isDimmed ? 0.14 : isHighlighted ? 0.95 : 0.45}
                    className="transition-opacity duration-150"
                  />
                  {/* Source (Many) anchor dot */}
                  <circle
                    cx={x1}
                    cy={srcY}
                    r={isHighlighted ? 4 : 3}
                    fill={strokeColor}
                    opacity={isDimmed ? 0.14 : 0.9}
                  />
                  {/* Target (One) ring */}
                  <circle
                    cx={x2}
                    cy={tgtY}
                    r={isHighlighted ? 4.5 : 3.5}
                    fill="var(--background)"
                    stroke={strokeColor}
                    strokeWidth={2}
                    opacity={isDimmed ? 0.14 : 0.95}
                  />
                  {/* Edge label pill on highlight */}
                  {isHighlighted && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x={-72}
                        y={-11}
                        width={144}
                        height={22}
                        rx={6}
                        fill="var(--background)"
                        stroke={strokeColor}
                        strokeWidth={1.2}
                        opacity={0.96}
                      />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={600}
                        fill="var(--foreground)"
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {rel.sourceColumn.length > 16
                          ? `${rel.sourceColumn.slice(0, 15)}…`
                          : rel.sourceColumn}{" "}
                        ({rel.onDelete === "CASCADE" ? "CAS" : rel.onDelete === "SET NULL" ? "NULL" : "RES"})
                      </text>
                    </g>
                  )}
                </g>
              )
            })}
          </svg>

          {/* Table Cards Layer */}
          {tables.map((table) => {
            const pos = positions[table.name] ?? { x: 0, y: 0 }
            const style = DOMAIN_STYLES[table.domain]
            const cols = getVisibleColumns(table, compact)
            const hiddenCount = table.columns.length - cols.length
            const isSelected = selectedTable === table.name
            const isConnected = connectedTables.has(table.name)
            const isDimmed = activeTable !== null && !isConnected

            return (
              <div
                key={table.name}
                data-er-card="true"
                onPointerDown={(e) => handleCardPointerDown(e, table.name)}
                onMouseEnter={() => setHoveredTable(table.name)}
                onMouseLeave={() => setHoveredTable(null)}
                style={{
                  left: pos.x,
                  top: pos.y,
                  width: CARD_WIDTH,
                }}
                className={`absolute overflow-hidden rounded-xl border bg-card shadow-sm transition-all duration-150 ${
                  isSelected
                    ? "z-20 ring-2 ring-blue-500 border-blue-500 shadow-lg"
                    : isConnected && activeTable
                      ? `z-10 ${style.border} shadow-md`
                      : "z-0 border-border hover:border-foreground/30"
                } ${isDimmed ? "opacity-30" : "opacity-100"}`}
              >
                {/* Card Header */}
                <div
                  className={`flex h-[44px] cursor-grab items-center justify-between gap-2 border-b px-3 active:cursor-grabbing ${style.headerBg}`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`size-2 shrink-0 rounded-full ${style.dot}`} />
                    <span className="truncate font-mono text-xs font-bold tracking-tight">
                      {table.name}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {showRowCounts && (
                      <Badge
                        variant="secondary"
                        className="h-5 rounded-md bg-background/75 px-1.5 font-mono text-[10px] font-semibold text-foreground tabular-nums"
                      >
                        {table.rowCount.toLocaleString()}
                      </Badge>
                    )}
                    <Badge
                      variant="secondary"
                      className="h-5 rounded-md bg-background/60 px-1.5 font-mono text-[10px] text-muted-foreground tabular-nums"
                    >
                      {table.columns.length}c
                    </Badge>
                  </div>
                </div>

                {/* Columns List */}
                <div className="divide-y divide-border/40 py-1">
                  {cols.map((col) => (
                    <div
                      key={col.name}
                      style={{ height: ROW_HEIGHT }}
                      className={`flex items-center justify-between gap-2 px-3 text-[11px] ${
                        col.isPrimaryKey
                          ? "bg-amber-500/5 font-semibold"
                          : col.isForeignKey
                            ? "bg-blue-500/5"
                            : ""
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        {col.isPrimaryKey ? (
                          <KeyRound className="size-3 shrink-0 text-amber-500" />
                        ) : col.isForeignKey ? (
                          <Link2 className="size-3 shrink-0 text-blue-500" />
                        ) : (
                          <span className="size-3 shrink-0" />
                        )}
                        <span className="truncate font-mono text-foreground">
                          {col.name}
                        </span>
                        {col.nullable && (
                          <span className="text-[10px] text-muted-foreground">?</span>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {col.dataType}
                      </span>
                    </div>
                  ))}
                  {hiddenCount > 0 && (
                    <div className="flex h-[22px] items-center justify-center text-[10px] text-muted-foreground">
                      +{hiddenCount} more columns
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Bottom Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-background/85 px-3 py-2 text-[11px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <KeyRound className="size-3 text-amber-500" />
            <span>PK</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Link2 className="size-3 text-blue-500" />
            <span>FK</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-muted-foreground" />
            <span>Required FK (NOT NULL)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-muted-foreground" />
            <span>Optional FK (NULL)</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          {compact ? (
            <Minimize2 className="size-3 text-blue-500" />
          ) : (
            <Maximize2 className="size-3 text-muted-foreground" />
          )}
          <span className="font-mono">
            {tables.length} tables · {visibleRelationships.length} links
          </span>
        </div>
      </div>
    </div>
  )
}
