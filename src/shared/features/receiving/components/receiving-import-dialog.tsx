"use client"

import * as React from "react"
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  GitMerge,
  Link2,
  Loader2,
  PlusCircle,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Unlink,
  Upload,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
  itemService,
  type MatchImportCandidate,
  type MatchImportRowResult,
} from "@/src/shared/apis/services/item.service"
import type { PosItem } from "@/src/shared/features/items/data/item-data"
import type { ReceivingLine } from "@/src/shared/features/receiving/data/receiving-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import {
  createEmptyColumnMapping,
  detectHeaderAndMapping,
  indexToExcelCol,
  mergeDuplicateRowsByNameAndPrice,
  parseImportMatrixWithMapping,
  readImportFileSheets,
  recomputeRowWarnings,
  roundMoney,
  type ColumnMapping,
  type ImportFieldKey,
  type ImportSheetData,
  type ParsedCsvRow,
} from "@/src/shared/utils/csv-import"

interface ReceivingImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  supplierId?: string | null
  catalogItems: PosItem[]
  onLoadLines: (lines: ReceivingLine[]) => void
}

const UNMAPPED_VALUE = "__unmapped__"
const NO_HEADER_VALUE = "__no_header__"

interface MappingFieldConfig {
  key: ImportFieldKey
  label: string
  required?: boolean
}

const RECEIVING_MAPPING_FIELDS: MappingFieldConfig[] = [
  { key: "name", label: "Item Name", required: true },
  { key: "costPrice", label: "Unit Cost / Price" },
  { key: "quantity", label: "Quantity" },
  { key: "baseUnit", label: "Unit" },
  { key: "totalUsd", label: "Amount / Total" },
  { key: "upc", label: "SKU / Barcode" },
  { key: "sourceNo", label: "Line #" },
  { key: "categoryFullPath", label: "Category" },
  { key: "notes", label: "Notes" },
]

function buildFallbackMatch(
  row: ParsedCsvRow,
  catalogItems: PosItem[],
): MatchImportRowResult {
  const upc = row.upc.trim().toLowerCase()
  const byUpc = upc
    ? catalogItems.find((item) => item.upc.trim().toLowerCase() === upc)
    : undefined
  const byName =
    !byUpc && row.name.trim()
      ? catalogItems.find(
          (item) =>
            item.name.trim().toLowerCase() === row.name.trim().toLowerCase(),
        )
      : undefined
  const found = byUpc ?? byName
  if (!found) {
    return {
      rowKey: row.rowKey,
      matchType: "none",
      matchedItem: null,
      suggestions: [],
    }
  }
  return {
    rowKey: row.rowKey,
    matchType: byUpc ? "exact_upc" : "exact_name",
    matchedItem: {
      id: found.id,
      name: found.name,
      upc: found.upc || null,
      baseUnit: found.baseUnit || "pcs",
      costPrice: found.costPrice,
      sellingPrice: found.sellingPrice,
      quantity: found.quantity,
      confidence: byUpc ? 100 : 95,
      costDiff: roundMoney(row.costPrice - found.costPrice),
    },
    suggestions: [],
  }
}

export function ReceivingImportDialog({
  open,
  onOpenChange,
  supplierId,
  catalogItems,
  onLoadLines,
}: ReceivingImportDialogProps) {
  const { t } = useAppSettings()
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const matchRequestIdRef = React.useRef(0)

  const [fileName, setFileName] = React.useState("")
  const [isDragging, setIsDragging] = React.useState(false)
  const [sheets, setSheets] = React.useState<ImportSheetData[]>([])
  const [selectedSheetIndex, setSelectedSheetIndex] = React.useState(0)
  const [headerRowIndex, setHeaderRowIndex] = React.useState(0)
  const [mapping, setMapping] = React.useState<ColumnMapping>(
    createEmptyColumnMapping,
  )
  const [showMappingPanel, setShowMappingPanel] = React.useState(false)
  const [skippedSummaryRows, setSkippedSummaryRows] = React.useState(0)
  const [detectedSheetTotal, setDetectedSheetTotal] = React.useState<
    number | null
  >(null)

  const [rows, setRows] = React.useState<ParsedCsvRow[]>([])
  const [matchResults, setMatchResults] = React.useState<
    Record<string, MatchImportRowResult>
  >({})
  const [manualLinks, setManualLinks] = React.useState<
    Record<string, MatchImportCandidate | null>
  >({})
  const [isMatching, setIsMatching] = React.useState(false)
  const [defaultCategory, setDefaultCategory] = React.useState("General")
  const [defaultBaseUnit, setDefaultBaseUnit] = React.useState("pcs")
  const [markupPercent, setMarkupPercent] = React.useState("25")
  const [parseError, setParseError] = React.useState("")

  const activeSheet = sheets[selectedSheetIndex] ?? null
  const activeMatrix = React.useMemo(
    () => activeSheet?.matrix ?? [],
    [activeSheet],
  )

  const runServerMatching = React.useCallback(
    async (parsedRows: ParsedCsvRow[]) => {
      const reqId = ++matchRequestIdRef.current
      if (parsedRows.length === 0) {
        setMatchResults({})
        setIsMatching(false)
        return
      }
      setIsMatching(true)
      try {
        const res = await itemService.matchImportRows({
          supplierId: supplierId || null,
          rows: parsedRows.map((r) => ({
            rowKey: r.rowKey,
            upc: r.upc || null,
            name: r.name,
            costPrice: r.costPrice,
          })),
        })
        if (matchRequestIdRef.current !== reqId) return
        const nextMap: Record<string, MatchImportRowResult> = {}
        for (const m of res.matches) {
          nextMap[m.rowKey] = m
        }
        setMatchResults(nextMap)
      } catch (err) {
        if (matchRequestIdRef.current !== reqId) return
        console.error("Fallback to local matching:", err)
        const fallbackMap: Record<string, MatchImportRowResult> = {}
        for (const r of parsedRows) {
          fallbackMap[r.rowKey] = buildFallbackMatch(r, catalogItems)
        }
        setMatchResults(fallbackMap)
      } finally {
        if (matchRequestIdRef.current === reqId) {
          setIsMatching(false)
        }
      }
    },
    [catalogItems, supplierId],
  )

  const applyMatrixParsing = React.useCallback(
    (
      matrix: string[][],
      nextHeaderRowIndex: number,
      nextMapping: ColumnMapping,
      shouldAutoOpenMapping = false,
    ) => {
      const markupNum = Number.parseFloat(markupPercent)
      const result = parseImportMatrixWithMapping(
        matrix,
        nextHeaderRowIndex,
        nextMapping,
        {
          defaultCategory: defaultCategory.trim() || "General",
          defaultBaseUnit: defaultBaseUnit.trim() || "pcs",
          markupPercent:
            Number.isFinite(markupNum) && markupNum > 0 ? markupNum : 0,
        },
      )

      setRows(result.rows)
      setSkippedSummaryRows(result.skippedSummaryRows)
      setDetectedSheetTotal(result.detectedSheetTotal)
      setManualLinks({})
      setMatchResults({})

      if (shouldAutoOpenMapping || result.rows.length === 0) {
        setShowMappingPanel(true)
      }

      if (result.rows.length > 0) {
        setParseError("")
        void runServerMatching(result.rows)
      }
    },
    [defaultBaseUnit, defaultCategory, markupPercent, runServerMatching],
  )

  const loadSheetWithAutoDetect = React.useCallback(
    (sheet: ImportSheetData) => {
      const detected = detectHeaderAndMapping(sheet.matrix, true)
      setHeaderRowIndex(detected.headerRowIndex)
      setMapping(detected.mapping)
      const shouldOpen =
        detected.confidence !== "high" || detected.mapping.name < 0
      setShowMappingPanel(shouldOpen)
      applyMatrixParsing(
        sheet.matrix,
        detected.headerRowIndex,
        detected.mapping,
        shouldOpen,
      )
    },
    [applyMatrixParsing],
  )

  const columnOptions = React.useMemo(() => {
    if (activeMatrix.length === 0) return []
    const maxCols = activeMatrix.reduce(
      (max, row) => Math.max(max, row.length),
      0,
    )
    const headerRow =
      headerRowIndex >= 0 ? (activeMatrix[headerRowIndex] ?? []) : []
    const firstDataRowIdx = headerRowIndex >= 0 ? headerRowIndex + 1 : 0
    const sampleRow = activeMatrix[firstDataRowIdx] ?? []

    return Array.from({ length: maxCols }, (_, colIdx) => {
      const colLetter = indexToExcelCol(colIdx)
      const headerText = (headerRow[colIdx] ?? "").trim()
      const sampleText = (sampleRow[colIdx] ?? "").trim()
      const label = headerText
        ? `${colLetter}: ${headerText}`
        : `Column ${colLetter}`
      const sample = sampleText
        ? sampleText.length > 24
          ? `${sampleText.slice(0, 24)}…`
          : sampleText
        : ""
      return {
        index: colIdx,
        label: sample ? `${label} (e.g. "${sample}")` : label,
      }
    })
  }, [activeMatrix, headerRowIndex])

  const headerRowOptions = React.useMemo(() => {
    const limit = Math.min(activeMatrix.length, 15)
    return Array.from({ length: limit }, (_, idx) => {
      const preview = (activeMatrix[idx] ?? [])
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 5)
        .join(" | ")
      return {
        index: idx,
        label: `Row ${idx + 1}: ${preview || "(empty)"}`,
      }
    })
  }, [activeMatrix])

  const mappedFieldCount = React.useMemo(
    () =>
      RECEIVING_MAPPING_FIELDS.filter((f) => mapping[f.key] >= 0).length,
    [mapping],
  )

  const getEffectiveMatch = React.useCallback(
    (rowKey: string): MatchImportCandidate | null => {
      if (Object.prototype.hasOwnProperty.call(manualLinks, rowKey)) {
        return manualLinks[rowKey] ?? null
      }
      return matchResults[rowKey]?.matchedItem ?? null
    },
    [manualLinks, matchResults],
  )

  const stats = React.useMemo(() => {
    let matched = 0
    let suggested = 0
    let newItems = 0
    let priceChanged = 0
    let ocrFlagged = 0
    let duplicates = 0
    let totalCost = 0

    for (const r of rows) {
      const effective = getEffectiveMatch(r.rowKey)
      const serverMatch = matchResults[r.rowKey]
      if (effective) {
        matched += 1
        if (
          Math.abs(roundMoney(r.costPrice - effective.costPrice)) >= 0.01 &&
          r.costPrice > 0
        ) {
          priceChanged += 1
        }
      } else {
        newItems += 1
        if (serverMatch && serverMatch.suggestions.length > 0) {
          suggested += 1
        }
      }

      if (r.needsReview || r.warnings.includes("ocr_uncertain")) ocrFlagged += 1
      if (
        r.warnings.includes("duplicate_name") ||
        r.warnings.includes("duplicate_price_diff")
      ) {
        duplicates += 1
      }
      totalCost = roundMoney(totalCost + r.costPrice * (r.quantity ?? 1))
    }
    return {
      matched,
      suggested,
      newItems,
      priceChanged,
      ocrFlagged,
      duplicates,
      totalCost,
    }
  }, [rows, getEffectiveMatch, matchResults])

  const processFile = async (file: File) => {
    setParseError("")
    setFileName(file.name)
    setManualLinks({})
    setMatchResults({})
    try {
      const loadedSheets = await readImportFileSheets(file)
      const nonEmptySheets = loadedSheets.filter((s) => s.matrix.length > 0)
      if (nonEmptySheets.length === 0) {
        setSheets([])
        setRows([])
        setParseError(t.items.importInvalidCsv)
        return
      }
      setSheets(nonEmptySheets)
      setSelectedSheetIndex(0)
      loadSheetWithAutoDetect(nonEmptySheets[0]!)
    } catch (error) {
      console.error("Error parsing receiving file:", error)
      setSheets([])
      setRows([])
      setParseError(t.items.importInvalidCsv)
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    await processFile(file)
    e.target.value = ""
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      void processFile(file)
    }
  }

  const handleSheetChange = (value: string) => {
    const idx = Number.parseInt(value, 10)
    if (!Number.isFinite(idx) || !sheets[idx]) return
    setSelectedSheetIndex(idx)
    loadSheetWithAutoDetect(sheets[idx]!)
  }

  const handleHeaderRowChange = (value: string) => {
    if (!activeSheet) return
    if (value === NO_HEADER_VALUE) {
      setHeaderRowIndex(-1)
      applyMatrixParsing(activeSheet.matrix, -1, mapping)
      return
    }
    const idx = Number.parseInt(value, 10)
    if (!Number.isFinite(idx)) return
    setHeaderRowIndex(idx)
    const sliced = activeSheet.matrix.slice(idx)
    const reDetected = detectHeaderAndMapping(sliced, true)
    const nextMapping =
      reDetected.headerRowIndex === 0 && reDetected.mapping.name >= 0
        ? reDetected.mapping
        : mapping
    setMapping(nextMapping)
    applyMatrixParsing(activeSheet.matrix, idx, nextMapping)
  }

  const handleMappingChange = (field: ImportFieldKey, value: string) => {
    if (!activeSheet) return
    const nextCol = value === UNMAPPED_VALUE ? -1 : Number.parseInt(value, 10)
    const nextMapping: ColumnMapping = {
      ...mapping,
      [field]: Number.isFinite(nextCol) ? nextCol : -1,
    }
    setMapping(nextMapping)
    applyMatrixParsing(activeSheet.matrix, headerRowIndex, nextMapping)
  }

  const updateRow = (rowKey: string, patch: Partial<ParsedCsvRow>) => {
    setRows((prev) =>
      recomputeRowWarnings(
        prev.map((r) => (r.rowKey === rowKey ? { ...r, ...patch } : r)),
      ),
    )
  }

  const removeRow = (rowKey: string) => {
    setRows((prev) =>
      recomputeRowWarnings(prev.filter((r) => r.rowKey !== rowKey)),
    )
  }

  const handleConfirmLoad = () => {
    if (rows.length === 0) return

    const markupNum = Number.parseFloat(markupPercent)
    const mult =
      Number.isFinite(markupNum) && markupNum > 0 ? 1 + markupNum / 100 : 0

    const lines: ReceivingLine[] = rows.map((row, index) => {
      const matched = getEffectiveMatch(row.rowKey)
      const qty = Math.max(1, row.quantity ?? 1)
      if (matched) {
        return {
          itemId: matched.id,
          name: matched.name,
          upc: matched.upc ?? "",
          unitName:
            row.baseUnit.trim() || matched.baseUnit || defaultBaseUnit || "pcs",
          sourceLineNo: row.sourceNo || undefined,
          supplierSku: row.upc.trim() || undefined,
          supplierItemName: row.name.trim() || undefined,
          unitCost: row.costPrice,
          quantity: qty,
          isNewItem: false,
        }
      }

      const computedSelling =
        row.sellingPrice > 0
          ? row.sellingPrice
          : mult > 0 && row.costPrice > 0
            ? roundMoney(row.costPrice * mult)
            : 0

      return {
        itemId: `new-csv-${Date.now()}-${index}`,
        name: row.name.trim(),
        upc: row.upc.trim(),
        unitName: row.baseUnit.trim() || defaultBaseUnit.trim() || "pcs",
        sourceLineNo: row.sourceNo || undefined,
        supplierSku: row.upc.trim() || undefined,
        supplierItemName: row.name.trim() || undefined,
        unitCost: row.costPrice,
        quantity: qty,
        isNewItem: true,
        newItemCategory:
          row.categoryFullPath.trim() || defaultCategory.trim() || "General",
        newItemSellingPrice: computedSelling,
        newItemNeedsReview: row.needsReview || computedSelling <= 0,
        newItemNotes: row.notes.trim() || undefined,
      }
    })

    onLoadLines(lines)
    onOpenChange(false)
  }

  const sheetTotalMatches =
    detectedSheetTotal !== null &&
    Math.abs(roundMoney(stats.totalCost - detectedSheetTotal)) <= 0.02

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="size-4.5 text-blue-600" />
            <span>{t.receiving.importCsvTitle}</span>
          </DialogTitle>
          <DialogDescription>{t.receiving.importCsvDesc}</DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed p-3.5 transition-colors ${
              isDragging
                ? "border-blue-500 bg-blue-500/10"
                : "bg-muted/30"
            }`}
          >
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">
                {fileName || t.items.importSelectFile}
              </p>
              <p className="text-xs text-muted-foreground">
                Dynamic Excel (.xlsx), CSV &amp; TSV import — Auto-detects any layout or map columns manually
              </p>
            </div>
            <div className="flex items-center gap-2">
              {activeSheet && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowMappingPanel((prev) => !prev)}
                  className="gap-1.5 text-xs"
                >
                  <SlidersHorizontal className="size-3.5" />
                  <span>Map Columns ({mappedFieldCount})</span>
                  {showMappingPanel ? (
                    <ChevronUp className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                <Upload className="size-3.5" />
                <span>{t.items.chooseCsv}</span>
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.xlsx,text/csv,text/tab-separated-values,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
            </div>
          </div>

          {parseError && (
            <p role="alert" className="text-sm text-destructive">
              {parseError}
            </p>
          )}

          {activeSheet && showMappingPanel && (
            <div className="space-y-3 rounded-xl border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {sheets.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Sheet:
                      </span>
                      <Select
                        value={String(selectedSheetIndex)}
                        onValueChange={(v) => {
                          if (v) handleSheetChange(v)
                        }}
                      >
                        <SelectTrigger className="h-7 w-40 bg-background text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {sheets.map((s, idx) => (
                            <SelectItem key={`${s.name}-${idx}`} value={String(idx)}>
                              {s.name} ({s.matrix.length} rows)
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Header Row:
                    </span>
                    <Select
                      value={
                        headerRowIndex < 0
                          ? NO_HEADER_VALUE
                          : String(headerRowIndex)
                      }
                      onValueChange={(v) => {
                        if (v) handleHeaderRowChange(v)
                      }}
                    >
                      <SelectTrigger className="h-7 w-72 bg-background text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_HEADER_VALUE}>
                          No header row (data starts Row 1)
                        </SelectItem>
                        {headerRowOptions.map((opt) => (
                          <SelectItem key={opt.index} value={String(opt.index)}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => loadSheetWithAutoDetect(activeSheet)}
                  className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="size-3" />
                  <span>Auto-detect</span>
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {RECEIVING_MAPPING_FIELDS.map((field) => {
                  const colValue =
                    mapping[field.key] >= 0
                      ? String(mapping[field.key])
                      : UNMAPPED_VALUE
                  const missingRequired =
                    field.required && mapping[field.key] < 0
                  return (
                    <div key={field.key} className="space-y-1">
                      <span
                        className={`text-[11px] font-medium ${
                          missingRequired
                            ? "text-destructive"
                            : "text-muted-foreground"
                        }`}
                      >
                        {field.label}
                        {field.required ? " *" : ""}
                      </span>
                      <Select
                        value={colValue}
                        onValueChange={(v) => {
                          if (v) handleMappingChange(field.key, v)
                        }}
                      >
                        <SelectTrigger
                          className={`h-7 w-full bg-background text-xs ${
                            missingRequired ? "border-destructive" : ""
                          }`}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={UNMAPPED_VALUE}>
                            — Not mapped —
                          </SelectItem>
                          {columnOptions.map((col) => (
                            <SelectItem
                              key={col.index}
                              value={String(col.index)}
                            >
                              {col.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {activeSheet && rows.length === 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
              No item rows parsed yet. Choose the correct{" "}
              <span className="font-semibold">Header Row</span> and map the{" "}
              <span className="font-semibold">Item Name</span> column above to
              preview your items.
            </div>
          )}

          {rows.length > 0 && (
            <>
              <div className="grid grid-cols-1 gap-2.5 rounded-lg border bg-muted/20 p-3 sm:grid-cols-3">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t.items.importDefaultCategory}
                  </span>
                  <Input
                    value={defaultCategory}
                    onChange={(e) => setDefaultCategory(e.target.value)}
                    placeholder="General"
                    className="h-8 bg-background text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t.items.importDefaultUnit}
                  </span>
                  <Input
                    value={defaultBaseUnit}
                    onChange={(e) => setDefaultBaseUnit(e.target.value)}
                    placeholder="pcs"
                    className="h-8 bg-background text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t.items.importMarkupPercent} (New Items)
                  </span>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={markupPercent}
                    onChange={(e) => setMarkupPercent(e.target.value)}
                    className="h-8 bg-background text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {isMatching && (
                    <Badge
                      variant="secondary"
                      className="gap-1 rounded-full text-xs"
                    >
                      <Loader2 className="size-3 animate-spin" />
                      Matching catalog...
                    </Badge>
                  )}
                  <Badge className="gap-1 rounded-full bg-emerald-600/15 text-xs text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300">
                    <Link2 className="size-3" />
                    {stats.matched} {t.receiving.importMatchedBadge}
                  </Badge>
                  {stats.suggested > 0 && (
                    <Badge className="gap-1 rounded-full bg-amber-500/15 text-xs text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">
                      <Sparkles className="size-3" />
                      {stats.suggested} Suggested
                    </Badge>
                  )}
                  <Badge className="gap-1 rounded-full bg-blue-600/15 text-xs text-blue-700 ring-1 ring-blue-500/30 dark:text-blue-300">
                    <PlusCircle className="size-3" />
                    {stats.newItems} {t.receiving.importNewItemBadge}
                  </Badge>
                  {stats.priceChanged > 0 && (
                    <Badge
                      variant="outline"
                      className="rounded-full border-orange-500/30 bg-orange-500/10 text-xs text-orange-700 dark:text-orange-300"
                    >
                      {stats.priceChanged} Cost Changed
                    </Badge>
                  )}
                  {stats.ocrFlagged > 0 && (
                    <Badge className="gap-1 rounded-full bg-amber-500/15 text-xs text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">
                      <AlertTriangle className="size-3" />
                      {stats.ocrFlagged} {t.items.needsReview}
                    </Badge>
                  )}
                  <Badge
                    variant="secondary"
                    className="rounded-full text-xs tabular-nums"
                  >
                    Total: ${stats.totalCost.toFixed(2)}
                  </Badge>
                  {detectedSheetTotal !== null && (
                    <Badge
                      className={`gap-1 rounded-full text-xs tabular-nums ${
                        sheetTotalMatches
                          ? "bg-emerald-600/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300"
                          : "bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300"
                      }`}
                    >
                      {sheetTotalMatches ? (
                        <CheckCircle2 className="size-3" />
                      ) : (
                        <AlertTriangle className="size-3" />
                      )}
                      {sheetTotalMatches
                        ? "Matches sheet total"
                        : `Sheet total: $${detectedSheetTotal.toFixed(2)}`}
                    </Badge>
                  )}
                  {skippedSummaryRows > 0 && detectedSheetTotal === null && (
                    <Badge
                      variant="outline"
                      className="rounded-full text-[11px] text-muted-foreground"
                    >
                      Skipped {skippedSummaryRows} summary row
                      {skippedSummaryRows > 1 ? "s" : ""}
                    </Badge>
                  )}
                </div>

                {stats.duplicates > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setRows((prev) => mergeDuplicateRowsByNameAndPrice(prev))
                    }
                    className="h-7 gap-1 px-2.5 text-xs"
                  >
                    <GitMerge className="size-3.5" />
                    <span>{t.items.importMergeDuplicates}</span>
                  </Button>
                )}
              </div>

              <div className="min-h-0 flex-1 overflow-auto rounded-lg border">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-muted/80 backdrop-blur-xs">
                    <TableRow>
                      <TableHead className="w-12 text-xs">#</TableHead>
                      <TableHead className="min-w-[240px] text-xs">
                        {t.receiving.itemCol}
                      </TableHead>
                      <TableHead className="w-40 text-xs">
                        Match / Link
                      </TableHead>
                      <TableHead className="w-28 text-xs">
                        {t.items.unitLabel}
                      </TableHead>
                      <TableHead className="w-24 text-right text-xs">
                        {t.receiving.unitCostCol}
                      </TableHead>
                      <TableHead className="w-20 text-right text-xs">
                        {t.receiving.qtyCol}
                      </TableHead>
                      <TableHead className="w-24 text-right text-xs">
                        {t.receiving.totalCol}
                      </TableHead>
                      <TableHead className="w-14 text-center text-xs">
                        Rev?
                      </TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => {
                      const matched = getEffectiveMatch(row.rowKey)
                      const serverMatch = matchResults[row.rowKey]
                      const topSuggestion = !matched
                        ? serverMatch?.suggestions[0]
                        : undefined
                      const costDiff =
                        matched && row.costPrice > 0
                          ? roundMoney(row.costPrice - matched.costPrice)
                          : 0
                      const lineTotal = roundMoney(
                        row.costPrice * (row.quantity ?? 1),
                      )

                      return (
                        <TableRow
                          key={row.rowKey}
                          className={
                            row.warnings.includes("math_mismatch")
                              ? "bg-destructive/5"
                              : row.needsReview ||
                                  row.warnings.includes("ocr_uncertain")
                                ? "bg-amber-500/5"
                                : undefined
                          }
                        >
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {row.sourceNo || "—"}
                          </TableCell>
                          <TableCell>
                            <div className="space-y-1">
                              <Input
                                value={row.name}
                                onChange={(e) =>
                                  updateRow(row.rowKey, {
                                    name: e.target.value,
                                  })
                                }
                                className="h-7 bg-background text-xs"
                              />
                              {(row.upc || row.warnings.length > 0) && (
                                <div className="flex flex-wrap gap-1">
                                  {row.upc && (
                                    <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                      {row.upc}
                                    </span>
                                  )}
                                  {row.warnings.includes(
                                    "missing_cost_price",
                                  ) && (
                                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                                      Missing Cost
                                    </span>
                                  )}
                                  {row.warnings.includes("ocr_uncertain") && (
                                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                                      OCR?
                                    </span>
                                  )}
                                  {row.warnings.includes("duplicate_name") && (
                                    <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-medium text-orange-700 dark:text-orange-300">
                                      Duplicate
                                    </span>
                                  )}
                                  {row.warnings.includes(
                                    "duplicate_price_diff",
                                  ) && (
                                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 dark:text-rose-300">
                                      Dup · Diff Price
                                    </span>
                                  )}
                                  {row.warnings.includes("math_mismatch") && (
                                    <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] font-medium text-destructive">
                                      ≠ ${row.totalUsd?.toFixed(2)}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            {matched ? (
                              <div className="space-y-1">
                                <div className="flex items-center gap-1">
                                  <Badge className="rounded-full bg-emerald-600/15 text-[10px] text-emerald-700 dark:text-emerald-300">
                                    {serverMatch?.matchType === "supplier_alias"
                                      ? "Alias"
                                      : serverMatch?.matchType === "exact_upc"
                                        ? "SKU"
                                        : t.receiving.importMatchedBadge}
                                  </Badge>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setManualLinks((prev) => ({
                                        ...prev,
                                        [row.rowKey]: null,
                                      }))
                                    }
                                    title="Unlink and create as new item"
                                    className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                  >
                                    <Unlink className="size-3" />
                                  </button>
                                </div>
                                <p className="max-w-[140px] truncate text-[10px] text-muted-foreground">
                                  {matched.name}
                                </p>
                                {Math.abs(costDiff) >= 0.01 && (
                                  <span
                                    className={`inline-block rounded px-1 py-0.5 text-[10px] font-medium tabular-nums ${
                                      costDiff > 0
                                        ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                    }`}
                                  >
                                    ${matched.costPrice.toFixed(2)} → $
                                    {row.costPrice.toFixed(2)}
                                  </span>
                                )}
                              </div>
                            ) : topSuggestion ? (
                              <div className="space-y-1">
                                <Badge className="rounded-full bg-amber-500/15 text-[10px] text-amber-700 dark:text-amber-300">
                                  {topSuggestion.confidence}% Match?
                                </Badge>
                                <p className="max-w-[140px] truncate text-[10px] text-foreground">
                                  {topSuggestion.name}
                                </p>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    setManualLinks((prev) => ({
                                      ...prev,
                                      [row.rowKey]: topSuggestion,
                                    }))
                                  }
                                  className="h-5 gap-1 px-1.5 text-[10px]"
                                >
                                  <Link2 className="size-2.5" />
                                  Link item
                                </Button>
                              </div>
                            ) : (
                              <Badge className="rounded-full bg-blue-600/15 text-[10px] text-blue-700 dark:text-blue-300">
                                {t.receiving.importNewItemBadge}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Input
                              value={row.baseUnit}
                              onChange={(e) =>
                                updateRow(row.rowKey, {
                                  baseUnit: e.target.value,
                                })
                              }
                              placeholder={defaultBaseUnit || "pcs"}
                              className="h-7 bg-background text-xs"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              value={row.costPrice}
                              onChange={(e) => {
                                const parsed = Number.parseFloat(e.target.value)
                                updateRow(row.rowKey, {
                                  costPrice: Number.isFinite(parsed)
                                    ? Math.max(0, parsed)
                                    : 0,
                                })
                              }}
                              className="h-7 bg-background text-right text-xs tabular-nums"
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="1"
                              step="1"
                              value={row.quantity ?? 1}
                              onChange={(e) => {
                                const parsed = Number.parseInt(
                                  e.target.value,
                                  10,
                                )
                                updateRow(row.rowKey, {
                                  quantity: Number.isFinite(parsed)
                                    ? Math.max(1, parsed)
                                    : 1,
                                })
                              }}
                              className="h-7 bg-background text-right text-xs tabular-nums"
                            />
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-medium tabular-nums">
                            ${lineTotal.toFixed(2)}
                          </TableCell>
                          <TableCell className="text-center">
                            <Checkbox
                              checked={row.needsReview}
                              onCheckedChange={(checked) =>
                                updateRow(row.rowKey, {
                                  needsReview: Boolean(checked),
                                })
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeRow(row.rowKey)}
                              className="size-7 text-muted-foreground hover:text-destructive"
                              aria-label="Remove row"
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </div>

        <DialogFooter className="pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t.items.cancel}
          </Button>
          <Button
            type="button"
            disabled={rows.length === 0 || isMatching}
            onClick={handleConfirmLoad}
            className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
          >
            <CheckCircle2 className="size-4" />
            <span>
              {t.receiving.importLoadLines} ({rows.length})
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
