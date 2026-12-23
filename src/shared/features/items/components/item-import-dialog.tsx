"use client"

import * as React from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GitMerge,
  Link2,
  Loader2,
  Percent,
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
import { toast } from "@/components/ui/toast"
import {
  itemService,
  type BulkImportMode,
  type BulkImportStockMode,
  type MatchImportCandidate,
  type MatchImportRowResult,
} from "@/src/shared/apis/services/item.service"
import { ITEM_CATEGORIES } from "@/src/shared/features/items/data/item-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import {
  mergeDuplicateRowsByNameAndPrice,
  parseImportFile,
  recomputeRowWarnings,
  roundMoney,
  type ParsedCsvRow,
} from "@/src/shared/utils/csv-import"

interface ItemImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: () => void
  categories?: string[]
}

export function ItemImportDialog({
  open,
  onOpenChange,
  onImported,
  categories,
}: ItemImportDialogProps) {
  const { t } = useAppSettings()

  const categoryChoices = React.useMemo(() => {
    const merged = new Set<string>(categories?.length ? categories : [...ITEM_CATEGORIES])
    if (merged.size === 0) merged.add("General")
    return Array.from(merged)
  }, [categories])

  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const [fileName, setFileName] = React.useState("")
  const [rows, setRows] = React.useState<ParsedCsvRow[]>([])
  const [matchResults, setMatchResults] = React.useState<
    Record<string, MatchImportRowResult>
  >({})
  const [manualLinks, setManualLinks] = React.useState<
    Record<string, MatchImportCandidate | null>
  >({})
  const [isMatching, setIsMatching] = React.useState(false)
  const [defaultCategory, setDefaultCategory] = React.useState<string>(
    categoryChoices[0] ?? "General",
  )
  const [defaultBaseUnit, setDefaultBaseUnit] = React.useState("pcs")
  const [markupPercent, setMarkupPercent] = React.useState("25")
  const [importMode, setImportMode] = React.useState<BulkImportMode>("upsert_by_name")
  const [stockMode, setStockMode] = React.useState<BulkImportStockMode>("add_stock")
  const [autoGenerateUpc, setAutoGenerateUpc] = React.useState(true)
  const [isImporting, setIsImporting] = React.useState(false)
  const [parseError, setParseError] = React.useState("")

  const getEffectiveMatch = React.useCallback(
    (rowKey: string): MatchImportCandidate | null => {
      if (Object.prototype.hasOwnProperty.call(manualLinks, rowKey)) {
        return manualLinks[rowKey] ?? null
      }
      if (importMode === "create_only") return null
      return matchResults[rowKey]?.matchedItem ?? null
    },
    [importMode, manualLinks, matchResults],
  )

  const summaryStats = React.useMemo(() => {
    let matched = 0
    let suggested = 0
    let priceChanged = 0
    let missingUpc = 0
    let ocrFlagged = 0
    let duplicates = 0
    let mathMismatch = 0
    for (const r of rows) {
      const effective = getEffectiveMatch(r.rowKey)
      const serverMatch = matchResults[r.rowKey]
      if (effective) {
        matched += 1
        if (Math.abs(roundMoney(r.costPrice - effective.costPrice)) >= 0.01 && r.costPrice > 0) {
          priceChanged += 1
        }
      } else if (serverMatch && serverMatch.suggestions.length > 0) {
        suggested += 1
      }
      if (!r.upc) missingUpc += 1
      if (r.needsReview || r.warnings.includes("ocr_uncertain")) ocrFlagged += 1
      if (
        r.warnings.includes("duplicate_name") ||
        r.warnings.includes("duplicate_price_diff")
      ) {
        duplicates += 1
      }
      if (r.warnings.includes("math_mismatch")) mathMismatch += 1
    }
    return { matched, suggested, priceChanged, missingUpc, ocrFlagged, duplicates, mathMismatch }
  }, [rows, getEffectiveMatch, matchResults])

  const handleDownloadTemplate = () => {
    const csv = [
      "source_no,product_name,quantity,unit,unit_price_usd,total_usd,sellingPrice,categoryFullPath,upc",
      '1,"Iced Latte",50,cup,1.50,75.00,3.50,Beverages,885100000101',
      '2,"Butter Croissant",30,pcs,1.20,36.00,3.25,Bakery,',
      '3,"Vitamin C Serum",25,bottle,14.00,350.00,22.00,skincare,885100000102',
    ].join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "items-import-template.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setParseError("")
    setFileName(file.name)
    setManualLinks({})
    setMatchResults({})
    try {
      const markupNum = Number.parseFloat(markupPercent)
      const parsed = await parseImportFile(file, {
        defaultCategory,
        defaultBaseUnit: defaultBaseUnit.trim() || "pcs",
        markupPercent: Number.isFinite(markupNum) && markupNum > 0 ? markupNum : 0,
      })
      if (parsed.length === 0) {
        setRows([])
        setParseError(t.items.importInvalidCsv)
        return
      }
      const withUpcCount = parsed.filter((r) => Boolean(r.upc)).length
      if (withUpcCount >= Math.ceil(parsed.length / 2)) {
        setImportMode("upsert_by_upc")
      }
      setRows(parsed)

      setIsMatching(true)
      itemService
        .matchImportRows({
          rows: parsed.map((r) => ({
            rowKey: r.rowKey,
            upc: r.upc || null,
            name: r.name,
            costPrice: r.costPrice,
          })),
        })
        .then((res) => {
          const nextMap: Record<string, MatchImportRowResult> = {}
          for (const m of res.matches) {
            nextMap[m.rowKey] = m
          }
          setMatchResults(nextMap)
        })
        .catch((err) => {
          console.error("Failed to match import rows:", err)
        })
        .finally(() => {
          setIsMatching(false)
        })
    } catch (error) {
      console.error("Error reading file:", error)
      setRows([])
      setParseError(t.items.importInvalidCsv)
    }
  }

  const updateRow = (rowKey: string, patch: Partial<ParsedCsvRow>) => {
    setRows((prev) =>
      recomputeRowWarnings(
        prev.map((row) => (row.rowKey === rowKey ? { ...row, ...patch } : row)),
      ),
    )
  }

  const removeRow = (rowKey: string) => {
    setRows((prev) =>
      recomputeRowWarnings(prev.filter((row) => row.rowKey !== rowKey)),
    )
  }

  const handleApplyMarkupToAll = () => {
    const pct = Number.parseFloat(markupPercent)
    if (!Number.isFinite(pct) || pct < 0) return
    const mult = 1 + pct / 100
    setRows((prev) =>
      recomputeRowWarnings(
        prev.map((row) => ({
          ...row,
          sellingPrice:
            row.costPrice > 0 ? roundMoney(row.costPrice * mult) : row.sellingPrice,
        })),
      ),
    )
  }

  const handleApplyDefaultsToAll = (nextCategory: string, nextUnit: string) => {
    setRows((prev) =>
      recomputeRowWarnings(
        prev.map((row) => ({
          ...row,
          categoryFullPath: nextCategory,
          baseUnit: row.baseUnit.trim() ? row.baseUnit : nextUnit.trim() || "pcs",
        })),
      ),
    )
  }

  const handleMergeDuplicates = () => {
    setRows((prev) => mergeDuplicateRowsByNameAndPrice(prev))
  }

  const handleImport = async () => {
    if (rows.length === 0 || isImporting) return

    setIsImporting(true)
    try {
      const response = await itemService.bulkImportItems({
        mode: importMode,
        stockMode,
        autoGenerateUpc,
        defaultCategory,
        defaultBaseUnit: defaultBaseUnit.trim() || "pcs",
        items: rows.map((row) => {
          const matched = getEffectiveMatch(row.rowKey)
          return {
            sourceNo: row.sourceNo || null,
            matchedItemId: matched?.id ?? null,
            supplierSku: row.upc.trim() || null,
            supplierItemName: row.name.trim() || null,
            name: row.name.trim(),
            upc: row.upc.trim() || null,
            categoryFullPath: row.categoryFullPath.trim() || defaultCategory,
            baseUnit: row.baseUnit.trim() || defaultBaseUnit.trim() || "pcs",
            costPrice: row.costPrice,
            sellingPrice: row.sellingPrice,
            quantity: row.quantity,
            needsReview: row.needsReview || row.sellingPrice <= 0,
            notes: row.notes.trim() || null,
          }
        }),
      })

      const { created, updated, failed, total } = response.summary
      onImported()

      toast.add({
        type: failed > 0 ? "warning" : "success",
        title: t.items.importCompleteTitle,
        description: `${created} created, ${updated} updated${failed > 0 ? `, ${failed} failed` : ""} (${total} total)`,
      })

      if (created > 0 || updated > 0) {
        onOpenChange(false)
      }
    } catch (error) {
      console.error("Error bulk importing items:", error)
      toast.add({
        type: "error",
        title: t.items.importInvalidCsv,
        description: error instanceof Error ? error.message : "Bulk import failed",
      })
    } finally {
      setIsImporting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isImporting && onOpenChange(next)}>
      <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="size-4.5 text-blue-600" />
            <span>{t.items.importCsvTitle}</span>
          </DialogTitle>
          <DialogDescription>{t.items.importCsvDesc}</DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed bg-muted/30 p-3.5">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">
                {fileName || t.items.importSelectFile}
              </p>
              <p className="text-xs text-muted-foreground">
                Supports Excel (.xlsx) &amp; CSV — Auto-matches existing items by SKU, Name, or Fuzzy similarity
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadTemplate}
                disabled={isImporting}
              >
                <Download className="size-3.5" />
                <span>{t.items.downloadTemplate}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isImporting}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                <Upload className="size-3.5" />
                <span>{t.items.chooseCsv}</span>
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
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

          {rows.length > 0 && (
            <>
              {/* Bulk Defaults & Controls Bar */}
              <div className="grid grid-cols-1 gap-2.5 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t.items.importDefaultCategory}
                  </span>
                  <Select
                    value={defaultCategory}
                    onValueChange={(val) => {
                      if (!val) return
                      setDefaultCategory(val)
                      handleApplyDefaultsToAll(val, defaultBaseUnit)
                    }}
                  >
                    <SelectTrigger className="h-8 bg-background text-xs">
                      <SelectValue>{defaultCategory}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {categoryChoices.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                    {t.items.importMarkupPercent}
                  </span>
                  <div className="flex gap-1.5">
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      value={markupPercent}
                      onChange={(e) => setMarkupPercent(e.target.value)}
                      className="h-8 bg-background text-xs tabular-nums"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleApplyMarkupToAll}
                      className="h-8 shrink-0 px-2 text-xs"
                    >
                      <Percent className="size-3" />
                      <span>{t.items.importApplyMarkup}</span>
                    </Button>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t.items.importDuplicateMode}
                  </span>
                  <Select
                    value={importMode}
                    onValueChange={(val) => {
                      if (!val) return
                      setImportMode(val as BulkImportMode)
                    }}
                  >
                    <SelectTrigger className="h-8 bg-background text-xs">
                      <SelectValue>
                        {importMode === "upsert_by_name"
                          ? t.items.importModeUpsertName
                          : importMode === "upsert_by_upc"
                            ? t.items.importModeUpsertUpc
                            : t.items.importModeCreateOnly}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="upsert_by_upc">
                        {t.items.importModeUpsertUpc}
                      </SelectItem>
                      <SelectItem value="upsert_by_name">
                        {t.items.importModeUpsertName}
                      </SelectItem>
                      <SelectItem value="create_only">
                        {t.items.importModeCreateOnly}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Matched Stock Mode
                  </span>
                  <Select
                    value={stockMode}
                    onValueChange={(val) => {
                      if (!val) return
                      setStockMode(val as BulkImportStockMode)
                    }}
                  >
                    <SelectTrigger className="h-8 bg-background text-xs">
                      <SelectValue>
                        {stockMode === "add_stock"
                          ? "Add to stock (+qty)"
                          : stockMode === "replace_stock"
                            ? "Replace stock (=qty)"
                            : "Keep stock (price only)"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="add_stock">Add to stock (+qty)</SelectItem>
                      <SelectItem value="replace_stock">Replace stock (=qty)</SelectItem>
                      <SelectItem value="keep_stock">Keep stock (price only)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Status Badges & Quick Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {isMatching && (
                    <Badge variant="secondary" className="gap-1 rounded-full text-xs">
                      <Loader2 className="size-3 animate-spin" />
                      Matching...
                    </Badge>
                  )}
                  <Badge className="rounded-full bg-blue-600 px-2.5 text-xs text-white tabular-nums">
                    {rows.length} {t.items.importRowsReady}
                  </Badge>
                  {summaryStats.matched > 0 && (
                    <Badge className="gap-1 rounded-full bg-emerald-600/15 text-xs text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300">
                      <Link2 className="size-3" />
                      {summaryStats.matched} Matched
                    </Badge>
                  )}
                  {summaryStats.suggested > 0 && (
                    <Badge className="gap-1 rounded-full bg-amber-500/15 text-xs text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">
                      <Sparkles className="size-3" />
                      {summaryStats.suggested} Suggested
                    </Badge>
                  )}
                  {summaryStats.priceChanged > 0 && (
                    <Badge
                      variant="outline"
                      className="rounded-full border-orange-500/30 bg-orange-500/10 text-xs text-orange-700 dark:text-orange-300"
                    >
                      {summaryStats.priceChanged} Cost Changed
                    </Badge>
                  )}
                  {summaryStats.ocrFlagged > 0 && (
                    <Badge className="gap-1 rounded-full bg-amber-500/15 text-xs text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">
                      <AlertTriangle className="size-3" />
                      {summaryStats.ocrFlagged} {t.items.needsReview}
                    </Badge>
                  )}
                  {summaryStats.duplicates > 0 && (
                    <Badge
                      variant="secondary"
                      className="rounded-full text-xs text-orange-700 dark:text-orange-300"
                    >
                      {summaryStats.duplicates} {t.items.importDuplicatesBadge}
                    </Badge>
                  )}
                  {summaryStats.mathMismatch > 0 && (
                    <Badge variant="destructive" className="rounded-full text-xs">
                      {summaryStats.mathMismatch} {t.items.importMathMismatch}
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {summaryStats.duplicates > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleMergeDuplicates}
                      disabled={isImporting}
                      className="h-7 gap-1 px-2.5 text-xs"
                    >
                      <GitMerge className="size-3.5" />
                      <span>{t.items.importMergeDuplicates}</span>
                    </Button>
                  )}
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
                    <Checkbox
                      checked={autoGenerateUpc}
                      onCheckedChange={(checked) =>
                        setAutoGenerateUpc(Boolean(checked))
                      }
                      disabled={isImporting}
                    />
                    <span>{t.items.autoGenerateUpc}</span>
                  </label>
                </div>
              </div>

              {/* Editable Review Table */}
              <div className="min-h-0 flex-1 overflow-auto rounded-lg border">
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-muted/80 backdrop-blur-xs">
                    <TableRow>
                      <TableHead className="w-10 text-xs">#</TableHead>
                      <TableHead className="min-w-[220px] text-xs">{t.items.name}</TableHead>
                      <TableHead className="w-36 text-xs">Match</TableHead>
                      <TableHead className="w-20 text-xs">{t.items.unitLabel}</TableHead>
                      <TableHead className="w-24 text-right text-xs">{t.items.costPrice}</TableHead>
                      <TableHead className="w-24 text-right text-xs">{t.items.sellingPrice}</TableHead>
                      <TableHead className="w-20 text-right text-xs">{t.items.quantity}</TableHead>
                      <TableHead className="w-14 text-center text-xs">Rev?</TableHead>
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

                      return (
                        <TableRow
                          key={row.rowKey}
                          className={
                            row.warnings.includes("math_mismatch")
                              ? "bg-destructive/5"
                              : row.needsReview || row.warnings.includes("ocr_uncertain")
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
                                  updateRow(row.rowKey, { name: e.target.value })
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
                                  {row.warnings.includes("missing_cost_price") && (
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
                                  {row.warnings.includes("duplicate_price_diff") && (
                                    <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 dark:text-rose-300">
                                      Dup · Diff Price
                                    </span>
                                  )}
                                  {row.warnings.includes("math_mismatch") && (
                                    <span className="rounded bg-destructive/15 px-1.5 py-0.5 text-[10px] font-medium text-destructive">
                                      Qty×Cost ≠ ${row.totalUsd?.toFixed(2)}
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
                                    Update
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
                                <p className="max-w-[130px] truncate text-[10px] text-foreground">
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
                                New
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Input
                              value={row.baseUnit}
                              onChange={(e) =>
                                updateRow(row.rowKey, { baseUnit: e.target.value })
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
                              min="0"
                              step="0.01"
                              value={row.sellingPrice}
                              onChange={(e) => {
                                const parsed = Number.parseFloat(e.target.value)
                                updateRow(row.rowKey, {
                                  sellingPrice: Number.isFinite(parsed)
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
                              min="0"
                              step="1"
                              value={row.quantity ?? ""}
                              onChange={(e) => {
                                const raw = e.target.value.trim()
                                const parsed =
                                  raw === "" ? null : Number.parseInt(raw, 10)
                                updateRow(row.rowKey, {
                                  quantity:
                                    parsed !== null && Number.isFinite(parsed)
                                      ? Math.max(0, parsed)
                                      : null,
                                })
                              }}
                              className="h-7 bg-background text-right text-xs tabular-nums"
                            />
                          </TableCell>
                          <TableCell className="text-center">
                            <Checkbox
                              checked={row.needsReview}
                              onCheckedChange={(checked) =>
                                updateRow(row.rowKey, { needsReview: Boolean(checked) })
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
            disabled={isImporting}
            onClick={() => onOpenChange(false)}
          >
            {t.items.cancel}
          </Button>
          <Button
            type="button"
            disabled={rows.length === 0 || isImporting || isMatching}
            onClick={() => void handleImport()}
            className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
          >
            {isImporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
            <span>
              {t.items.startImport} ({rows.length})
            </span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
