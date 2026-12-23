"use client"

import * as React from "react"
import {
  Banknote,
  Barcode,
  Building2,
  CheckCircle2,
  CloudDownload,
  FileSpreadsheet,
  Landmark,
  Loader2,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Wallet,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import {
  isLikelyBarcode,
  useBarcodeScanner,
} from "@/hooks/use-barcode-scanner"
import {
  itemService,
  type ItemApiRecord,
} from "@/src/shared/apis/services/item.service"
import {
  receivingService,
  type ReceivingApiRecord,
} from "@/src/shared/apis/services/receiving.service"
import { supplierService } from "@/src/shared/apis/services/supplier.service"
import { CUSTOMER_LOCATIONS } from "@/src/shared/features/customer/data/customer-data"
import type { PosItem } from "@/src/shared/features/items/data/item-data"
import { ReceivingImportDialog } from "@/src/shared/features/receiving/components/receiving-import-dialog"
import type {
  ReceivingLine,
  ReceivingMode,
  ReceivingPaymentType,
  ReceivingRecord,
} from "@/src/shared/features/receiving/data/receiving-data"
import {
  formatKhr,
  formatUsd,
} from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { notifyStockAlertsUpdated } from "@/src/shared/utils/stock-alerts-events"

function mapApiItemToPosItem(record: ItemApiRecord): PosItem {
  const parsedCost = Number(record.costPrice)
  const parsedSelling = Number(record.sellingPrice)
  return {
    id: record.id,
    name: record.name,
    upc: record.upc ?? "",
    categoryFullPath: record.categoryFullPath,
    baseUnit: record.baseUnit ?? "pcs",
    costPrice: Number.isNaN(parsedCost) ? 0 : parsedCost,
    sellingPrice: Number.isNaN(parsedSelling) ? 0 : parsedSelling,
    quantity: record.quantity,
    imageTone: null,
  }
}

function mapApiReceivingToRecord(rec: ReceivingApiRecord): ReceivingRecord {
  const dt = new Date(rec.createdAt)
  return {
    id: rec.id,
    poNumber: rec.poNumber,
    date: Number.isNaN(dt.getTime())
      ? rec.createdAt
      : dt.toLocaleString("en-US", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
    supplierName: rec.supplierName ?? "Supplier",
    location: rec.location,
    totalUnits: rec.totalUnits,
    totalCost: rec.totalCost,
    paymentType: rec.paymentType,
    mode: rec.mode,
  }
}

export function ReceivingView() {
  const { t } = useAppSettings()

  const [mode, setMode] = React.useState<ReceivingMode>("receive")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [catalogItems, setCatalogItems] = React.useState<PosItem[]>([])
  const [supplierOptions, setSupplierOptions] = React.useState<
    Array<{ id: string; companyName: string }>
  >([])
  const [lines, setLines] = React.useState<ReceivingLine[]>([])
  const [supplierId, setSupplierId] = React.useState<string>("")
  const [referenceNo, setReferenceNo] = React.useState("")
  const [location, setLocation] = React.useState<string>(CUSTOMER_LOCATIONS[0])
  const [paymentType, setPaymentType] =
    React.useState<ReceivingPaymentType>("bank")
  const [notes, setNotes] = React.useState("")
  const [history, setHistory] = React.useState<ReceivingRecord[]>([])
  const [importDialogOpen, setImportDialogOpen] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [successMessage, setSuccessMessage] = React.useState<string | null>(
    null
  )

  const searchInputRef = React.useRef<HTMLInputElement | null>(null)
  const scanAutoSubmitTimerRef = React.useRef<ReturnType<
    typeof setTimeout
  > | null>(null)
  const lastSearchInputTimeRef = React.useRef<number>(0)
  const rapidInputCountRef = React.useRef<number>(0)

  React.useEffect(() => {
    searchInputRef.current?.focus({ preventScroll: true })
    return () => {
      if (scanAutoSubmitTimerRef.current !== null) {
        clearTimeout(scanAutoSubmitTimerRef.current)
      }
    }
  }, [])

  React.useEffect(() => {
    const handlePointerUp = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement)) return
      if (
        target.closest(
          'input, textarea, select, [contenteditable="true"], [role="combobox"], [role="listbox"], [role="option"], [role="dialog"]'
        )
      ) {
        return
      }
      requestAnimationFrame(() => {
        const active = document.activeElement
        if (
          active instanceof HTMLElement &&
          active.matches(
            'input, textarea, select, [contenteditable="true"], [role="combobox"]'
          )
        ) {
          return
        }
        searchInputRef.current?.focus({ preventScroll: true })
      })
    }

    document.addEventListener("pointerup", handlePointerUp)
    return () => {
      document.removeEventListener("pointerup", handlePointerUp)
    }
  }, [])

  React.useEffect(() => {
    let cancelled = false

    Promise.allSettled([
      itemService.listItems({ limit: 100 }),
      supplierService.getSuppliers({ limit: 100 }),
      receivingService.listReceivings({ limit: 20 }),
    ]).then(([itemsRes, suppliersRes, receivingsRes]) => {
      if (cancelled) return
      if (itemsRes.status === "fulfilled") {
        setCatalogItems(itemsRes.value.data.map(mapApiItemToPosItem))
      }
      if (suppliersRes.status === "fulfilled") {
        const mapped = suppliersRes.value.data.map((s) => ({
          id: s.id,
          companyName: s.companyName,
        }))
        setSupplierOptions(mapped)
        setSupplierId((prev) =>
          prev && mapped.some((s) => s.id === prev) ? prev : (mapped[0]?.id ?? "")
        )
      }
      if (receivingsRes.status === "fulfilled") {
        setHistory(receivingsRes.value.data.map(mapApiReceivingToRecord))
      }
    })

    return () => {
      cancelled = true
    }
  }, [])

  const matchingItems = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return catalogItems.slice(0, 6)
    return catalogItems
      .filter(
        (item) =>
          item.name.toLowerCase().includes(query) ||
          item.upc.toLowerCase().includes(query) ||
          item.categoryFullPath.toLowerCase().includes(query)
      )
      .slice(0, 6)
  }, [catalogItems, searchQuery])

  const selectedSupplier = React.useMemo(
    () =>
      supplierOptions.find((s) => s.id === supplierId) ??
      supplierOptions[0] ??
      null,
    [supplierId, supplierOptions]
  )

  const totalUnits = React.useMemo(
    () => lines.reduce((sum, line) => sum + line.quantity, 0),
    [lines]
  )

  const totalCost = React.useMemo(
    () => lines.reduce((sum, line) => sum + line.unitCost * line.quantity, 0),
    [lines]
  )

  const handleAddItem = React.useCallback((item: PosItem) => {
    setSuccessMessage(null)
    setLines((prev) => {
      const existing = prev.find((line) => line.itemId === item.id)
      if (existing) {
        return prev.map((line) =>
          line.itemId === item.id
            ? { ...line, quantity: line.quantity + 1 }
            : line
        )
      }
      return [
        ...prev,
        {
          itemId: item.id,
          name: item.name,
          upc: item.upc,
          unitCost: Math.max(0, item.costPrice),
          quantity: 1,
        },
      ]
    })
  }, [])

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const prefillItemId = params.get("itemId")
    if (!prefillItemId) return

    let cancelled = false
    itemService
      .getItemById(prefillItemId)
      .then((record) => {
        if (!cancelled) {
          handleAddItem(mapApiItemToPosItem(record))
        }
      })
      .catch((error) => {
        if (!cancelled) {
          console.error("Error pre-filling receiving item:", error)
        }
      })

    return () => {
      cancelled = true
    }
  }, [handleAddItem])

  const handleBarcodeScan = React.useCallback(
    async (code: string) => {
      const trimmed = code.trim()
      if (!trimmed) return

      try {
        const record = await itemService.getItemByUpc(trimmed)
        handleAddItem(mapApiItemToPosItem(record))
      } catch (error) {
        console.error("Error looking up item by UPC:", error)
        toast.add({
          type: "error",
          title: t.receiving.barcodeNotFound,
          description: trimmed,
        })
      }
    },
    [handleAddItem, t.receiving.barcodeNotFound]
  )

  useBarcodeScanner((code) => {
    void handleBarcodeScan(code)
  })

  const clearScanAutoSubmit = React.useCallback(() => {
    if (scanAutoSubmitTimerRef.current !== null) {
      clearTimeout(scanAutoSubmitTimerRef.current)
      scanAutoSubmitTimerRef.current = null
    }
    rapidInputCountRef.current = 0
    lastSearchInputTimeRef.current = 0
  }, [])

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value
    const delta = nextValue.length - searchQuery.length
    setSearchQuery(nextValue)

    if (scanAutoSubmitTimerRef.current !== null) {
      clearTimeout(scanAutoSubmitTimerRef.current)
      scanAutoSubmitTimerRef.current = null
    }

    if (!nextValue.trim()) {
      clearScanAutoSubmit()
      return
    }

    const now = Date.now()
    const isBurst = delta >= 4
    const isRapidChar =
      delta > 0 &&
      lastSearchInputTimeRef.current > 0 &&
      now - lastSearchInputTimeRef.current <= 150

    if (isBurst || isRapidChar) {
      rapidInputCountRef.current += delta
    } else {
      rapidInputCountRef.current = delta > 0 ? delta : 0
    }
    lastSearchInputTimeRef.current = now

    if (isLikelyBarcode(nextValue) && (isBurst || rapidInputCountRef.current >= 5)) {
      const candidate = nextValue.trim()
      scanAutoSubmitTimerRef.current = setTimeout(() => {
        clearScanAutoSubmit()
        setSearchQuery("")
        void handleBarcodeScan(candidate)
      }, 220)
    }
  }

  const handleSearchPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").trim()
    if (isLikelyBarcode(pasted)) {
      e.preventDefault()
      clearScanAutoSubmit()
      setSearchQuery("")
      void handleBarcodeScan(pasted)
    }
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return
    const query = searchQuery.trim()
    if (!query) return
    e.preventDefault()
    clearScanAutoSubmit()

    const exactMatch = catalogItems.find(
      (item) =>
        item.upc.toLowerCase() === query.toLowerCase() ||
        item.name.toLowerCase() === query.toLowerCase()
    )
    if (exactMatch) {
      handleAddItem(exactMatch)
      setSearchQuery("")
      return
    }

    void handleBarcodeScan(query)
    setSearchQuery("")
  }

  const handleUpdateQty = (itemId: string, delta: number) => {
    setLines((prev) =>
      prev
        .map((line) =>
          line.itemId === itemId
            ? { ...line, quantity: line.quantity + delta }
            : line
        )
        .filter((line) => line.quantity > 0)
    )
  }

  const handleUpdateCost = (itemId: string, value: string) => {
    const parsed = Number.parseFloat(value)
    setLines((prev) =>
      prev.map((line) =>
        line.itemId === itemId
          ? { ...line, unitCost: Number.isNaN(parsed) ? 0 : Math.max(0, parsed) }
          : line
      )
    )
  }

  const handleRemoveLine = (itemId: string) => {
    setLines((prev) => prev.filter((line) => line.itemId !== itemId))
  }

  const handleClear = () => {
    setLines([])
    setNotes("")
    setSuccessMessage(null)
  }

  const handleCompleteReceiving = async () => {
    if (lines.length === 0 || isSubmitting) return
    if (!selectedSupplier) {
      toast.add({
        type: "error",
        title: "Supplier required",
        description: "Please create or select a supplier first.",
      })
      return
    }

    const now = new Date()
    const poNumber =
      referenceNo.trim() ||
      `${mode === "receive" ? "PO" : "RET"}-${now.getFullYear()}-${String(
        Math.floor(1000 + Math.random() * 9000)
      )}`

    setIsSubmitting(true)
    try {
      const apiRecord = await receivingService.createReceiving({
        mode,
        supplierId: selectedSupplier.id,
        poNumber,
        location,
        paymentType,
        notes: notes.trim() || null,
        lines: lines.map((line) =>
          line.isNewItem
            ? {
              itemId: null,
              sourceLineNo: line.sourceLineNo ?? null,
              supplierSku: line.supplierSku ?? (line.upc || null),
              supplierItemName: line.supplierItemName ?? line.name,
              unitCost: line.unitCost,
              quantity: line.quantity,
              newItem: {
                name: line.name,
                upc: line.upc || null,
                categoryFullPath: line.newItemCategory || "General",
                baseUnit: line.unitName || "pcs",
                sellingPrice: line.newItemSellingPrice ?? 0,
                needsReview: line.newItemNeedsReview ?? false,
                notes: line.newItemNotes ?? null,
                autoGenerateUpc: !line.upc,
              },
            }
            : {
              itemId: line.itemId,
              sourceLineNo: line.sourceLineNo ?? null,
              supplierSku: line.supplierSku ?? null,
              supplierItemName: line.supplierItemName ?? null,
              unitCost: line.unitCost,
              quantity: line.quantity,
            }
        ),
      })

      setHistory((prev) => [mapApiReceivingToRecord(apiRecord), ...prev])
      setLines([])
      setNotes("")
      setReferenceNo("")
      setSuccessMessage(t.receiving.completedBanner)
      notifyStockAlertsUpdated()
      toast.add({
        type: "success",
        title: t.receiving.completedBanner,
        description: apiRecord.poNumber,
      })

      // Refresh catalog items in case new items were created inline
      itemService
        .listItems({ limit: 100 })
        .then((res) => setCatalogItems(res.data.map(mapApiItemToPosItem)))
        .catch(() => { })
    } catch (error) {
      console.error("Error recording receiving:", error)
      toast.add({
        type: "error",
        title: "Failed to record receiving",
        description:
          error instanceof Error ? error.message : "Please check supplier and items.",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {successMessage && (
        <Alert className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="size-4" />
          <AlertDescription className="text-emerald-700 dark:text-emerald-300">
            {successMessage}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1fr_380px]">
        {/* Left: Item Picker, Receiving Table, and Recent History */}
        <div className="flex flex-col gap-5">
          {/* Mode + Item Search Bar */}
          <Card className="gap-3 p-4 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border bg-muted/50 p-0.5">
                <button
                  type="button"
                  onClick={() => setMode("receive")}
                  className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${mode === "receive"
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <CloudDownload className="size-3.5" />
                  <span>{t.receiving.modeReceive}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode("return")}
                  className={`flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${mode === "return"
                      ? "bg-rose-600 text-white shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                    }`}
                >
                  <RotateCcw className="size-3.5" />
                  <span>{t.receiving.modeReturn}</span>
                </button>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setImportDialogOpen(true)}
                className="h-8 gap-1.5 text-xs"
              >
                <FileSpreadsheet className="size-3.5 text-blue-600" />
                <span>{t.receiving.importCsvButton}</span>
              </Button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                value={searchQuery}
                onChange={handleSearchChange}
                onPaste={handleSearchPaste}
                onKeyDown={handleSearchKeyDown}
                placeholder={t.receiving.searchItemPlaceholder}
                className="h-10 bg-muted/40 pr-10 pl-9 focus-visible:bg-background"
              />
              <Barcode className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground/60" />
            </div>

            {/* Quick Add Chips */}
            {matchingItems.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium text-muted-foreground">
                  {t.receiving.quickAddLabel}:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {matchingItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleAddItem(item)}
                      className="inline-flex h-7 items-center gap-1.5 rounded-lg border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-blue-500/40 hover:bg-blue-500/5 hover:text-blue-600"
                    >
                      <Plus className="size-3 text-blue-600" />
                      <span>{item.name}</span>
                      {item.costPrice > 0 && (
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {formatUsd(item.costPrice)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Active Receiving Items Table */}
          <Card className="gap-0 overflow-hidden py-0 shadow-xs">
            <CardHeader className="flex flex-row items-center justify-between border-b px-5 py-3.5">
              <div className="flex items-center gap-2">
                <CardTitle className="text-sm font-semibold">
                  {t.receiving.itemsTableTitle}
                </CardTitle>
                <Badge className="h-5 rounded-full bg-blue-600 px-2 text-xs text-white tabular-nums">
                  {lines.length}
                </Badge>
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {lines.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                    <Package className="size-5" />
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {t.receiving.emptyTitle}
                  </p>
                  <p className="max-w-sm text-xs text-muted-foreground">
                    {t.receiving.emptyDesc}
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/35 hover:bg-muted/35">
                      <TableHead className="pl-5 text-xs font-semibold text-muted-foreground">
                        {t.receiving.itemCol}
                      </TableHead>
                      <TableHead className="w-36 text-xs font-semibold text-muted-foreground">
                        {t.receiving.unitCostCol}
                      </TableHead>
                      <TableHead className="w-32 text-xs font-semibold text-muted-foreground">
                        {t.receiving.qtyCol}
                      </TableHead>
                      <TableHead className="w-28 text-right text-xs font-semibold text-muted-foreground">
                        {t.receiving.totalCol}
                      </TableHead>
                      <TableHead className="w-12 pr-4" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lines.map((line) => (
                      <TableRow key={line.itemId} className="h-14">
                        <TableCell className="pl-5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {line.sourceLineNo && (
                              <span className="font-mono text-[11px] text-muted-foreground">
                                #{line.sourceLineNo}
                              </span>
                            )}
                            <p className="font-medium text-foreground">
                              {line.name}
                            </p>
                            {line.isNewItem && (
                              <Badge className="rounded-full bg-blue-600/15 px-2 py-0 text-[10px] font-medium text-blue-700 dark:text-blue-300">
                                {t.receiving.importNewItemBadge}
                              </Badge>
                            )}
                            {line.unitName && (
                              <Badge variant="secondary" className="rounded-full px-1.5 py-0 text-[10px]">
                                {line.unitName}
                              </Badge>
                            )}
                          </div>
                          {line.upc && (
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {line.upc}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={line.unitCost}
                            onChange={(e) =>
                              handleUpdateCost(line.itemId, e.target.value)
                            }
                            className="h-8 w-28 text-xs font-medium tabular-nums"
                          />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(line.itemId, -1)}
                              className="flex size-7 items-center justify-center rounded-md border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="size-3" />
                            </button>
                            <span className="w-8 text-center text-xs font-semibold tabular-nums">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUpdateQty(line.itemId, 1)}
                              className="flex size-7 items-center justify-center rounded-md border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                              aria-label="Increase quantity"
                            >
                              <Plus className="size-3" />
                            </button>
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatUsd(line.unitCost * line.quantity)}
                        </TableCell>
                        <TableCell className="pr-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(line.itemId)}
                            className="rounded-md p-1.5 text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
                            aria-label={`Remove ${line.name}`}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Recent Receivings History */}
          <Card className="gap-0 overflow-hidden py-0 shadow-xs">
            <CardHeader className="border-b px-5 py-3.5">
              <CardTitle className="text-sm font-semibold">
                {t.receiving.recentTitle}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/35 hover:bg-muted/35">
                    <TableHead className="pl-5 text-xs font-semibold text-muted-foreground">
                      {t.receiving.poNumber}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.receiving.date}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.receiving.supplierCol}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.receiving.unitsCol}
                    </TableHead>
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.receiving.totalCol}
                    </TableHead>
                    <TableHead className="pr-5 text-right text-xs font-semibold text-muted-foreground">
                      {t.receiving.statusCol}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="py-8 text-center text-xs text-muted-foreground"
                      >
                        No recent receivings yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    history.map((rec) => (
                      <TableRow key={rec.id} className="h-13">
                        <TableCell className="pl-5 font-mono text-xs font-medium text-blue-600">
                          {rec.poNumber}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums">
                          {rec.date}
                        </TableCell>
                        <TableCell className="font-medium text-foreground">
                          {rec.supplierName}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {rec.totalUnits}
                        </TableCell>
                        <TableCell className="font-semibold tabular-nums">
                          {formatUsd(rec.totalCost)}
                        </TableCell>
                        <TableCell className="pr-5 text-right">
                          <Badge
                            variant="secondary"
                            className={
                              rec.mode === "receive"
                                ? "rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300"
                            }
                          >
                            {rec.mode === "receive"
                              ? t.receiving.statusReceived
                              : t.receiving.statusReturned}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>

        {/* Right: Supplier & Receiving Summary Panel */}
        <Card className="sticky top-18 gap-0 overflow-hidden py-0 shadow-xs">
          <CardHeader className="border-b px-4 py-3.5">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                <Building2 className="size-4" />
              </div>
              <CardTitle className="text-sm font-semibold">
                {t.receiving.supplierLabel}
              </CardTitle>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 p-4">
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">
                {t.receiving.supplierLabel}
              </Label>
              <Select
                value={supplierId}
                disabled={supplierOptions.length === 0}
                onValueChange={(value) => {
                  if (value) setSupplierId(value)
                }}
              >
                <SelectTrigger className="w-full bg-background text-xs">
                  <SelectValue placeholder="No suppliers available">
                    {selectedSupplier?.companyName}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {supplierOptions.map((supplier) => (
                    <SelectItem key={supplier.id} value={supplier.id}>
                      {supplier.companyName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="grid gap-1.5">
                <Label
                  htmlFor="receiving-po"
                  className="text-xs text-muted-foreground"
                >
                  {t.receiving.referenceNo}
                </Label>
                <Input
                  id="receiving-po"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="Auto-generated"
                  className="h-8 font-mono text-xs"
                />
              </div>

              <div className="grid gap-1.5">
                <Label className="text-xs text-muted-foreground">
                  {t.receiving.locationLabel}
                </Label>
                <Select
                  value={location}
                  onValueChange={(value) => {
                    if (value) setLocation(value)
                  }}
                >
                  <SelectTrigger className="h-8 w-full bg-background text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CUSTOMER_LOCATIONS.map((loc) => (
                      <SelectItem key={loc} value={loc}>
                        {loc}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                {t.receiving.paymentType}
              </Label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "cash", label: t.receiving.paymentCash, icon: Banknote },
                    { id: "bank", label: t.receiving.paymentBank, icon: Landmark },
                    { id: "credit", label: t.receiving.paymentCredit, icon: Wallet },
                  ] as const
                ).map((method) => {
                  const Icon = method.icon
                  const active = paymentType === method.id
                  return (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentType(method.id)}
                      className={`flex h-9 flex-col items-center justify-center gap-0.5 rounded-lg border px-1 text-[11px] font-medium transition-all ${active
                          ? "border-blue-600 bg-blue-600/10 text-blue-700 ring-1 ring-blue-600/20 dark:text-blue-300"
                          : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                    >
                      <Icon className="size-3.5" />
                      <span className="truncate">{method.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label
                htmlFor="receiving-notes"
                className="text-xs text-muted-foreground"
              >
                {t.receiving.notesLabel}
              </Label>
              <Textarea
                id="receiving-notes"
                rows={2}
                placeholder={t.receiving.notesPlaceholder}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="resize-none text-xs"
              />
            </div>

            <Separator />

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>{t.receiving.totalUnits}</span>
                <span className="font-semibold text-foreground tabular-nums">
                  {totalUnits}
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-sm font-semibold text-foreground">
                  {t.receiving.totalCost}
                </span>
                <div className="text-right tabular-nums">
                  <p className="text-xl font-bold text-blue-600">
                    {formatUsd(totalCost)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatKhr(totalCost)}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-[auto_1fr] gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={handleClear}
                disabled={lines.length === 0}
                className="h-10 px-3"
              >
                {t.receiving.clear}
              </Button>
              <Button
                type="button"
                onClick={() => void handleCompleteReceiving()}
                disabled={lines.length === 0 || !selectedSupplier || isSubmitting}
                className={`h-10 gap-1.5 text-white shadow-xs ${mode === "receive"
                    ? "bg-blue-600 hover:bg-blue-700"
                    : "bg-rose-600 hover:bg-rose-700"
                  }`}
              >
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <CloudDownload className="size-4" />
                )}
                <span>{t.receiving.completeReceiving}</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <ReceivingImportDialog
        key={importDialogOpen ? "rec-import-open" : "rec-import-closed"}
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        supplierId={selectedSupplier?.id ?? null}
        catalogItems={catalogItems}
        onLoadLines={(importedLines) => {
          setSuccessMessage(null)
          setLines((prev) => {
            const next = [...prev]
            for (const incoming of importedLines) {
              const existingIdx = next.findIndex(
                (line) => line.itemId === incoming.itemId,
              )
              if (existingIdx >= 0) {
                const current = next[existingIdx]!
                next[existingIdx] = {
                  ...current,
                  quantity: current.quantity + incoming.quantity,
                  unitCost:
                    incoming.unitCost > 0 ? incoming.unitCost : current.unitCost,
                  unitName: incoming.unitName || current.unitName,
                }
              } else {
                next.push(incoming)
              }
            }
            return next
          })
        }}
      />
    </div>
  )
}

export default ReceivingView
