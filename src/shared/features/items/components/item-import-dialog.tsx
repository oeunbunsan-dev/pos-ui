"use client"

import * as React from "react"
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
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
import { Progress } from "@/components/ui/progress"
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
  type ItemInput,
} from "@/src/shared/apis/services/item.service"
import { ITEM_CATEGORIES } from "@/src/shared/features/items/data/item-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface ParsedImportRow {
  name: string
  upc: string
  categoryFullPath: string
  costPrice: number
  sellingPrice: number
  quantity: number | null
}

function parseCsvLines(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, "")
  const rows: string[][] = []
  let currentRow: string[] = []
  let currentField = ""
  let inQuotes = false

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i]
    const next = cleaned[i + 1]

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"'
        i += 1
      } else if (ch === '"') {
        inQuotes = false
      } else {
        currentField += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ",") {
      currentRow.push(currentField.trim())
      currentField = ""
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && next === "\n") {
        i += 1
      }
      currentRow.push(currentField.trim())
      if (currentRow.some((cell) => cell.length > 0)) {
        rows.push(currentRow)
      }
      currentRow = []
      currentField = ""
    } else {
      currentField += ch
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim())
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow)
    }
  }

  return rows
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, "")
}

function parseItemsCsv(text: string): ParsedImportRow[] {
  const matrix = parseCsvLines(text)
  if (matrix.length < 2) return []

  const headers = matrix[0].map(normalizeHeader)
  const findCol = (aliases: string[]) =>
    headers.findIndex((h) => aliases.includes(h))

  const nameIdx = findCol(["name", "itemname", "productname", "title"])
  const upcIdx = findCol(["upc", "upceanisbn", "barcode", "ean", "sku"])
  const categoryIdx = findCol(["categoryfullpath", "category", "categoryname"])
  const costIdx = findCol(["costprice", "cost", "unitcost"])
  const sellingIdx = findCol(["sellingprice", "price", "unitprice", "saleprice"])
  const qtyIdx = findCol(["quantity", "qty", "stock"])

  if (nameIdx === -1) return []

  const parsed: ParsedImportRow[] = []
  for (let i = 1; i < matrix.length; i += 1) {
    const cols = matrix[i]
    const name = (cols[nameIdx] ?? "").trim()
    if (!name) continue

    const rawUpc = upcIdx >= 0 ? (cols[upcIdx] ?? "").trim() : ""
    const rawCategory =
      categoryIdx >= 0 ? (cols[categoryIdx] ?? "").trim() : ""
    const rawCost = costIdx >= 0 ? Number.parseFloat(cols[costIdx] ?? "") : 0
    const rawSelling =
      sellingIdx >= 0 ? Number.parseFloat(cols[sellingIdx] ?? "") : 0
    const rawQtyStr = qtyIdx >= 0 ? (cols[qtyIdx] ?? "").trim() : ""
    const rawQty =
      rawQtyStr === "" || rawQtyStr.toLowerCase() === "not set"
        ? null
        : Number.parseInt(rawQtyStr, 10)

    parsed.push({
      name,
      upc: rawUpc,
      categoryFullPath: rawCategory || ITEM_CATEGORIES[0],
      costPrice: Number.isFinite(rawCost) ? rawCost : 0,
      sellingPrice: Number.isFinite(rawSelling) ? rawSelling : 0,
      quantity: rawQty !== null && Number.isFinite(rawQty) ? rawQty : null,
    })
  }

  return parsed
}

interface ItemImportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: () => void
}

export function ItemImportDialog({
  open,
  onOpenChange,
  onImported,
}: ItemImportDialogProps) {
  const { t } = useAppSettings()

  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const [fileName, setFileName] = React.useState("")
  const [rows, setRows] = React.useState<ParsedImportRow[]>([])
  const [autoGenerateUpc, setAutoGenerateUpc] = React.useState(true)
  const [isImporting, setIsImporting] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  const [processedCount, setProcessedCount] = React.useState(0)
  const [parseError, setParseError] = React.useState("")

  const missingUpcCount = React.useMemo(
    () => rows.filter((r) => !r.upc).length,
    [rows]
  )

  const handleDownloadTemplate = () => {
    const csv = [
      "name,upc,categoryFullPath,costPrice,sellingPrice,quantity",
      '"Iced Latte",885100000101,Beverages,1.50,3.50,50',
      '"Butter Croissant",,Bakery,1.20,3.25,30',
      '"Vitamin C Serum",885100000102,skincare,14.00,22.00,25',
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
    try {
      const content = await file.text()
      const parsed = parseItemsCsv(content)
      if (parsed.length === 0) {
        setRows([])
        setParseError(t.items.importInvalidCsv)
        return
      }
      setRows(parsed)
    } catch (error) {
      console.error("Error reading CSV:", error)
      setRows([])
      setParseError(t.items.importInvalidCsv)
    }
  }

  const handleImport = async () => {
    if (rows.length === 0 || isImporting) return

    setIsImporting(true)
    setProcessedCount(0)
    setProgress(0)

    let createdCount = 0
    let failedCount = 0

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i]
      try {
        let upc = row.upc
        if (!upc && autoGenerateUpc) {
          const generated = await itemService.generateItemUpc()
          upc = generated.upc
        }

        const payload: ItemInput = {
          name: row.name,
          upc: upc || undefined,
          categoryFullPath: row.categoryFullPath,
          costPrice: row.costPrice,
          sellingPrice: row.sellingPrice,
          quantity: row.quantity,
        }
        await itemService.createItem(payload)
        createdCount += 1
      } catch (error) {
        console.error(`Error importing row "${row.name}":`, error)
        failedCount += 1
      }

      const done = i + 1
      setProcessedCount(done)
      setProgress(Math.round((done / rows.length) * 100))
    }

    setIsImporting(false)
    onImported()

    toast.add({
      type: failedCount > 0 ? "warning" : "success",
      title: t.items.importCompleteTitle,
      description: `${createdCount} / ${rows.length}${failedCount > 0 ? ` (${failedCount} failed)` : ""}`,
    })

    if (createdCount > 0) {
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isImporting && onOpenChange(next)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="size-4.5 text-blue-600" />
            <span>{t.items.importCsvTitle}</span>
          </DialogTitle>
          <DialogDescription>{t.items.importCsvDesc}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed bg-muted/30 p-4">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">
                {fileName || t.items.importSelectFile}
              </p>
              <p className="text-xs text-muted-foreground">
                name, upc, categoryFullPath, costPrice, sellingPrice, quantity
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
                accept=".csv,text/csv"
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
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Badge className="rounded-full bg-blue-600 px-2.5 text-xs text-white tabular-nums">
                    {rows.length} {t.items.importRowsReady}
                  </Badge>
                  {missingUpcCount > 0 && (
                    <Badge variant="secondary" className="rounded-full text-xs tabular-nums">
                      {missingUpcCount} {t.items.importMissingUpc}
                    </Badge>
                  )}
                </div>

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

              <div className="max-h-56 overflow-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead className="text-xs">{t.items.name}</TableHead>
                      <TableHead className="text-xs">{t.items.upc}</TableHead>
                      <TableHead className="text-xs">
                        {t.items.categoryLabel}
                      </TableHead>
                      <TableHead className="text-right text-xs">
                        {t.items.sellingPrice}
                      </TableHead>
                      <TableHead className="text-right text-xs">
                        {t.items.quantity}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.slice(0, 8).map((row, index) => (
                      <TableRow key={`${row.name}-${index}`}>
                        <TableCell className="text-xs font-medium">
                          {row.name}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">
                          {row.upc || (autoGenerateUpc ? "AUTO" : "—")}
                        </TableCell>
                        <TableCell className="text-xs">
                          {row.categoryFullPath}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          ${row.sellingPrice.toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {row.quantity ?? t.items.notSet}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}

          {isImporting && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="size-3.5 animate-spin text-blue-600" />
                  {t.items.importingProgress}
                </span>
                <span>
                  {processedCount} / {rows.length} ({progress}%)
                </span>
              </div>
              <Progress value={progress} />
            </div>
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
            disabled={rows.length === 0 || isImporting}
            onClick={() => void handleImport()}
            className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
          >
            {isImporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <CheckCircle2 className="size-4" />
            )}
            <span>{t.items.startImport}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
