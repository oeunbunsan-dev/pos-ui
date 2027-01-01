"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  FolderPlus,
  ImageIcon,
  MoreHorizontal,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  Printer,
  Ruler,
  Search,
  Settings,
  Trash2,
  Upload,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { toast } from "@/components/ui/toast"
import { useBarcodeScanner } from "@/hooks/use-barcode-scanner"
import { itemService } from "@/src/shared/apis/services/item.service"
import {
  unitService,
  type MasterUnitRecord,
  type UnitPresetApiRecord,
} from "@/src/shared/apis/services/unit.service"
import type {
  ItemApiRecord,
  ItemCategoryRecord,
  ItemSearchField,
  ItemStockStatus,
} from "@/src/shared/apis/services/item.service"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { CategoryFormDialog } from "@/src/shared/features/items/components/category-form-dialog"
import { resolveImageUrl } from "@/src/shared/apis/services/upload.service"
import { BarcodePrintDialog } from "@/src/shared/features/items/components/barcode-print-dialog"
import {
  ItemFormDialog,
  type ItemFormValues,
} from "@/src/shared/features/items/components/item-form-dialog"
import { ItemImportDialog } from "@/src/shared/features/items/components/item-import-dialog"
import { QuickStockAdjustPopover } from "@/src/shared/features/items/components/quick-stock-adjust-popover"
import { UnitsManagerView } from "@/src/shared/features/items/components/units-manager-view"
import {
  formatCurrency,
  ITEM_CATEGORIES,
  type PosItem,
} from "@/src/shared/features/items/data/item-data"
import { formatStockBreakdown } from "@/src/shared/features/items/utils/stock-breakdown"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

const PAGE_SIZE = 9
type SearchField = ItemSearchField

interface VisibleColumns {
  upc: boolean
  category: boolean
  costPrice: boolean
  sellingPrice: boolean
  quantity: boolean
  image: boolean
}

const THUMBNAIL_TONES: Record<
  NonNullable<PosItem["imageTone"]>,
  string
> = {
  amber:
    "bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/25 dark:text-amber-300",
  emerald:
    "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300",
  blue: "bg-blue-500/15 text-blue-700 ring-1 ring-blue-500/25 dark:text-blue-300",
  rose: "bg-rose-500/15 text-rose-700 ring-1 ring-rose-500/25 dark:text-rose-300",
}

function mapItemRecord(record: ItemApiRecord): PosItem {
  return {
    id: record.id,
    name: record.name,
    upc: record.upc ?? "",
    categoryFullPath: record.categoryFullPath,
    baseUnit: record.baseUnit ?? "pcs",
    costPrice: Number(record.costPrice),
    sellingPrice: Number(record.sellingPrice),
    quantity: record.quantity,
    lowStockThreshold: record.lowStockThreshold ?? 5,
    imageUrl: record.imageUrl ?? null,
    imageTone: null,
    needsReview: Boolean(record.needsReview),
    notes: record.notes ?? null,
    units: (record.units ?? []).map((u) => ({
      id: u.id,
      unitName: u.unitName,
      conversionFactor: u.conversionFactor,
      barcode: u.barcode ?? "",
      costPrice: Number(u.costPrice),
      sellingPrice: Number(u.sellingPrice),
      isBaseUnit: u.isBaseUnit,
      isDefaultSale: u.isDefaultSale,
      isDefaultReceive: u.isDefaultReceive,
    })),
  }
}

export function ItemView() {
  const { t } = useAppSettings()
  const router = useRouter()

  const [items, setItems] = React.useState<PosItem[]>([])
  const [itemTotal, setItemTotal] = React.useState(0)
  const [totalPages, setTotalPages] = React.useState(1)
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [hasRequestError, setHasRequestError] = React.useState(false)
  const [searchInput, setSearchInput] = React.useState("")
  const [appliedSearch, setAppliedSearch] = React.useState("")
  const [fieldFilter, setFieldFilter] = React.useState<SearchField>("all")
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all")
  const [stockFilter, setStockFilter] = React.useState<ItemStockStatus>(() => {
    if (typeof window === "undefined") return "all"
    const initialStock = new URLSearchParams(window.location.search).get(
      "stockStatus"
    )
    if (
      initialStock === "in_stock" ||
      initialStock === "low_stock" ||
      initialStock === "out_of_stock" ||
      initialStock === "untracked"
    ) {
      return initialStock
    }
    return "all"
  })
  const [needsReviewOnly, setNeedsReviewOnly] = React.useState(false)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [visibleColumns, setVisibleColumns] = React.useState<VisibleColumns>({
    upc: true,
    category: true,
    costPrice: true,
    sellingPrice: true,
    quantity: true,
    image: true,
  })

  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [categoryDialogOpen, setCategoryDialogOpen] = React.useState(false)
  const [importDialogOpen, setImportDialogOpen] = React.useState(false)
  const [printDialogOpen, setPrintDialogOpen] = React.useState(false)
  const [printTargets, setPrintTargets] = React.useState<PosItem[]>([])
  const [previewItem, setPreviewItem] = React.useState<{
    name: string
    imageUrl: string
    category?: string
    upc?: string
  } | null>(null)
  const [editingItem, setEditingItem] = React.useState<PosItem | null>(null)
  const [scannedUpc, setScannedUpc] = React.useState("")
  const [apiCategories, setApiCategories] = React.useState<string[]>([])
  const [categoryRefreshKey, setCategoryRefreshKey] = React.useState(0)
  const [activeTab, setActiveTab] = React.useState<"items" | "units">("items")
  const [masterUnits, setMasterUnits] = React.useState<MasterUnitRecord[]>([])
  const [unitPresets, setUnitPresets] = React.useState<UnitPresetApiRecord[]>([])
  const [isLoadingUnits, setIsLoadingUnits] = React.useState(true)

  React.useEffect(() => {
    let isCurrentRequest = true

    Promise.all([unitService.listUnits(), unitService.listPresets()])
      .then(([unitsList, presetsList]) => {
        if (!isCurrentRequest) return
        setMasterUnits(unitsList)
        setUnitPresets(presetsList)
      })
      .catch((error) => {
        if (isCurrentRequest) {
          console.error("Error fetching master units:", error)
        }
      })
      .finally(() => {
        if (isCurrentRequest) {
          setIsLoadingUnits(false)
        }
      })

    return () => {
      isCurrentRequest = false
    }
  }, [])

  React.useEffect(() => {
    let isCurrentRequest = true

    const fetchCategories = async () => {
      try {
        const records = await itemService.listItemCategories()
        if (isCurrentRequest) {
          const names = records
            .map((record) => (record.fullPath || record.name).trim())
            .filter(Boolean)
          setApiCategories(Array.from(new Set(names)))
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching categories:", error)
        }
      }
    }

    void fetchCategories()

    return () => {
      isCurrentRequest = false
    }
  }, [categoryRefreshKey])

  const categoryOptions = React.useMemo(() => {
    const merged = new Set<string>(apiCategories)
    for (const item of items) {
      if (item.categoryFullPath.trim()) {
        merged.add(item.categoryFullPath.trim())
      }
    }
    if (merged.size === 0) {
      for (const fallback of ITEM_CATEGORIES) {
        merged.add(fallback)
      }
    }
    return Array.from(merged)
  }, [apiCategories, items])

  const handleCategoryCreated = React.useCallback(
    (category: string | ItemCategoryRecord) => {
      const label =
        typeof category === "string"
          ? category.trim()
          : (category.fullPath || category.name).trim()
      if (label) {
        setApiCategories((prev) =>
          prev.includes(label) ? prev : [...prev, label]
        )
      }
      setCategoryRefreshKey((prev) => prev + 1)
    },
    []
  )

  React.useEffect(() => {
    let isCurrentRequest = true

    const fetchItems = async () => {
      try {
        const response = await itemService.listItems({
          search: appliedSearch.trim() || undefined,
          field: fieldFilter,
          category: categoryFilter === "all" ? undefined : categoryFilter,
          stockStatus: stockFilter === "all" ? undefined : stockFilter,
          needsReview: needsReviewOnly ? true : undefined,
          page: currentPage,
          limit: PAGE_SIZE,
        })

        if (isCurrentRequest) {
          setItems(response.data.map(mapItemRecord))
          setItemTotal(response.meta.total)
          const nextTotalPages = Math.max(1, response.meta.totalPages)
          setTotalPages(nextTotalPages)
          setHasRequestError(false)
          if (currentPage > nextTotalPages) {
            setCurrentPage(nextTotalPages)
          }
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching items:", error)
          setHasRequestError(true)
        }
      }
    }

    void fetchItems()

    return () => {
      isCurrentRequest = false
    }
  }, [
    appliedSearch,
    categoryFilter,
    currentPage,
    fieldFilter,
    needsReviewOnly,
    refreshKey,
    stockFilter,
  ])

  const fieldLabels: Record<SearchField, string> = {
    all: t.items.all,
    name: t.items.name,
    upc: t.items.upc,
    category: t.items.categoryLabel,
  }

  const safePage = Math.min(currentPage, totalPages)

  const pageNumbers = React.useMemo(() => {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }, [totalPages])

  const allOnPageSelected =
    items.length > 0 && items.every((item) => selectedIds.includes(item.id))

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setAppliedSearch(searchInput)
    setCurrentPage(1)
  }

  const handleToggleAllOnPage = (checked: boolean) => {
    if (checked) {
      const pageIds = items.map((item) => item.id)
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])))
    } else {
      const pageIdSet = new Set(items.map((item) => item.id))
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)))
    }
  }

  const handleToggleRow = (id: string, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((existing) => existing !== id)
    )
  }

  const handleOpenCreate = () => {
    setEditingItem(null)
    setScannedUpc("")
    setDialogOpen(true)
  }

  const handleOpenEdit = (item: PosItem) => {
    setEditingItem(item)
    setScannedUpc("")
    setDialogOpen(true)
  }

  const handleBarcodeScan = React.useCallback(
    async (code: string) => {
      const trimmed = code.trim()
      if (!trimmed) return

      try {
        const record = await itemService.getItemByUpc(trimmed)
        setEditingItem(mapItemRecord(record))
        setScannedUpc("")
        setDialogOpen(true)
      } catch {
        setEditingItem(null)
        setScannedUpc(trimmed)
        setDialogOpen(true)
        toast.add({
          type: "info",
          title: trimmed,
          description: t.items.scanCreateHint,
        })
      }
    },
    [t.items.scanCreateHint]
  )

  useBarcodeScanner(
    (code) => {
      void handleBarcodeScan(code)
    },
    {
      enabled:
        !dialogOpen &&
        !importDialogOpen &&
        !categoryDialogOpen &&
        !printDialogOpen,
    }
  )

  const handleOpenPrintDialog = (targetItems: PosItem[]) => {
    const withUpc = targetItems.filter((item) => item.upc.trim().length > 0)
    if (withUpc.length === 0) {
      toast.add({
        type: "warning",
        title: t.items.noUpcToPrint,
      })
      return
    }
    setPrintTargets(withUpc)
    setPrintDialogOpen(true)
  }

  const handlePrintSelectedBarcodes = () => {
    const selectedItems = items.filter((item) => selectedIds.includes(item.id))
    handleOpenPrintDialog(selectedItems)
  }

  const handleSaveItem = async (values: ItemFormValues) => {
    if (editingItem) {
      await itemService.updateItem(editingItem.id, values)
    } else {
      await itemService.createItem(values)
      setCurrentPage(1)
    }
    setRefreshKey((prev) => prev + 1)
  }

  const handleDuplicateItem = async (item: PosItem) => {
    try {
      await itemService.duplicateItem(item.id)
      setCurrentPage(1)
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      console.error("Error duplicating item:", error)
      setHasRequestError(true)
    }
  }

  const handleQuickStockAdjust = async (
    item: PosItem,
    nextQuantity: number,
    reasonLabel: string
  ) => {
    try {
      const updated = await itemService.updateItem(item.id, {
        quantity: nextQuantity,
      })
      const mapped = mapItemRecord(updated)
      setItems((prev) =>
        prev.map((existing) => (existing.id === item.id ? mapped : existing))
      )
      const breakdown = formatStockBreakdown(
        nextQuantity,
        item.units,
        item.baseUnit
      )
      toast.add({
        type: "success",
        title: t.items.stockAdjustedSuccess,
        description: `${item.name} → ${breakdown.formatted} (${reasonLabel})`,
      })
    } catch (error) {
      console.error("Error adjusting item stock:", error)
      toast.add({
        type: "error",
        title: t.items.saveError,
      })
      throw error
    }
  }

  const handleDeleteItem = async (id: string) => {
    try {
      await itemService.deleteItem(id)
      setSelectedIds((prev) => prev.filter((existing) => existing !== id))
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      console.error("Error deleting item:", error)
      setHasRequestError(true)
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return

    try {
      await itemService.bulkDeleteItems(selectedIds)
      setSelectedIds([])
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      console.error("Error deleting selected items:", error)
      setHasRequestError(true)
    }
  }

  const handleExportCsv = async () => {
    try {
      const exportItems: PosItem[] = []
      for (let page = 1; page <= totalPages; page += 1) {
        const response = await itemService.listItems({
          search: appliedSearch.trim() || undefined,
          field: fieldFilter,
          category: categoryFilter === "all" ? undefined : categoryFilter,
          page,
          limit: PAGE_SIZE,
        })
        exportItems.push(...response.data.map(mapItemRecord))
      }

      const header = [
        "Name",
        "UPC/EAN/ISBN",
        "Category Full Path",
        "Cost Price",
        "Selling Price",
        "Quantity",
      ]
      const rows = exportItems.map((item) => [
        `"${item.name.replace(/"/g, '""')}"`,
        `"${item.upc.replace(/"/g, '""')}"`,
        `"${item.categoryFullPath.replace(/"/g, '""')}"`,
        item.costPrice.toFixed(2),
        item.sellingPrice.toFixed(2),
        item.quantity === null ? "Not set" : String(item.quantity),
      ])
      const csv = [header.join(","), ...rows.map((r) => r.join(","))].join(
        "\n",
      )
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = "items.csv"
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error("Error exporting items:", error)
      setHasRequestError(true)
    }
  }

  const toggleColumn = (key: keyof VisibleColumns) => {
    setVisibleColumns((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const renderQuantity = (
    qty: number | null,
    threshold = 5,
    units?: PosItem["units"],
    baseUnit?: string
  ) => {
    if (qty === null) {
      return (
        <span className="text-xs text-muted-foreground/75">
          {t.items.stockUntracked}
        </span>
      )
    }
    if (qty === 0) {
      return (
        <Badge
          variant="secondary"
          className="h-5 rounded-full bg-rose-500/10 px-2 text-xs font-medium text-rose-700 tabular-nums dark:text-rose-300"
        >
          0
        </Badge>
      )
    }
    const breakdown = formatStockBreakdown(qty, units, baseUnit)
    const badgeClass =
      qty <= threshold
        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
        : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"

    if (breakdown.hasPackagingBreakdown) {
      return (
        <div
          className="flex flex-col items-start gap-0.5"
          title={breakdown.baseFormatted}
        >
          <Badge
            variant="secondary"
            className={`h-5 rounded-full px-2 text-xs font-medium tabular-nums ${badgeClass}`}
          >
            {breakdown.formatted}
          </Badge>
          <span className="pl-1 text-[10px] text-muted-foreground tabular-nums">
            {breakdown.baseFormatted}
          </span>
        </div>
      )
    }

    return (
      <Badge
        variant="secondary"
        className={`h-5 rounded-full px-2 text-xs font-medium tabular-nums ${badgeClass}`}
      >
        {qty}
      </Badge>
    )
  }

  const stockLabels: Record<ItemStockStatus, string> = {
    all: t.items.stockAll,
    in_stock: t.items.stockInStock,
    low_stock: t.items.stockLowStock,
    out_of_stock: t.items.stockOutOfStock,
    untracked: t.items.stockUntracked,
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Sub-navigation Tabs: All Items | Units & Presets */}
      <div className="flex items-center gap-1.5 self-start rounded-xl border bg-card p-1 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab("items")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "items"
              ? "bg-blue-600 text-white shadow-2xs"
              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <Package className="size-3.5" />
          <span>{t.items.tabAllItems}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("units")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "units"
              ? "bg-blue-600 text-white shadow-2xs"
              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          <Ruler className="size-3.5" />
          <span>{t.items.tabUnits}</span>
          {masterUnits.length > 0 && (
            <span
              className={`rounded-full px-1.5 py-0 text-[10px] tabular-nums ${
                activeTab === "units"
                  ? "bg-white/20 text-white"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              {masterUnits.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === "units" ? (
        <UnitsManagerView
          units={masterUnits}
          presets={unitPresets}
          categories={apiCategories}
          isLoading={isLoadingUnits}
          onUnitsChange={setMasterUnits}
          onPresetsChange={setUnitPresets}
          onCategoryCreated={(catName) => {
            setApiCategories((prev) =>
              prev.includes(catName) ? prev : [...prev, catName]
            )
          }}
        />
      ) : (
        <>
      {/* Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-3.5 shadow-2xs xl:flex-row xl:items-end xl:justify-between">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-wrap items-end gap-2.5"
        >
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value)
                setAppliedSearch(e.target.value)
                setCurrentPage(1)
              }}
              placeholder={t.items.searchPlaceholder}
              className="h-9 bg-muted/40 pl-9 focus-visible:bg-background"
            />
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.items.fieldsLabel}:
            </span>
            <Select
              value={fieldFilter}
              onValueChange={(value) => {
                if (!value) return
                setFieldFilter(value as SearchField)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-36 bg-background">
                <SelectValue>{fieldLabels[fieldFilter]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.items.all}</SelectItem>
                <SelectItem value="name">{t.items.name}</SelectItem>
                <SelectItem value="upc">{t.items.upc}</SelectItem>
                <SelectItem value="category">{t.items.categoryLabel}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.items.categoryLabel}:
            </span>
            <Select
              value={categoryFilter}
              onValueChange={(value) => {
                if (!value) return
                setCategoryFilter(value)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-40 bg-background">
                <SelectValue>
                  {categoryFilter === "all" ? t.items.all : categoryFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.items.all}</SelectItem>
                {categoryOptions.map((category) => (
                  <SelectItem key={category} value={category}>
                    {category}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-muted-foreground">
              {t.items.stockStatusLabel}:
            </span>
            <Select
              value={stockFilter}
              onValueChange={(value) => {
                if (!value) return
                setStockFilter(value as ItemStockStatus)
                setCurrentPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-36 bg-background">
                <SelectValue>{stockLabels[stockFilter]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.items.stockAll}</SelectItem>
                <SelectItem value="in_stock">{t.items.stockInStock}</SelectItem>
                <SelectItem value="low_stock">
                  {t.items.stockLowStock}
                </SelectItem>
                <SelectItem value="out_of_stock">
                  {t.items.stockOutOfStock}
                </SelectItem>
                <SelectItem value="untracked">
                  {t.items.stockUntracked}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            variant={needsReviewOnly ? "default" : "outline"}
            onClick={() => {
              setNeedsReviewOnly((prev) => !prev)
              setCurrentPage(1)
            }}
            className={`h-9 gap-1.5 px-3 text-xs ${
              needsReviewOnly
                ? "bg-amber-600 text-white hover:bg-amber-700"
                : "text-amber-700 hover:bg-amber-500/10 dark:text-amber-300"
            }`}
          >
            <AlertTriangle className="size-3.5" />
            <span>{t.items.needsReview}</span>
          </Button>

          <Button
            type="submit"
            className="h-9 gap-1.5 bg-blue-600 px-4 text-white hover:bg-blue-700"
          >
            <Search className="size-4" />
            <span>{t.items.search}</span>
          </Button>
        </form>

        <div className="flex items-center gap-2 self-end xl:self-auto">
          <Button
            type="button"
            variant="outline"
            onClick={() => setCategoryDialogOpen(true)}
            className="h-9 gap-1.5 px-3.5"
          >
            <FolderPlus className="size-4" />
            <span>{t.items.newCategory}</span>
          </Button>

          <Button
            type="button"
            onClick={handleOpenCreate}
            className="h-9 gap-1.5 bg-blue-600 px-4 text-white shadow-xs hover:bg-blue-700"
          >
            <Plus className="size-4" />
            <span>{t.items.newItem}</span>
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="icon"
                  className="size-9 rounded-lg"
                  aria-label="More options"
                />
              }
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => setImportDialogOpen(true)}>
                <Upload className="size-4" />
                <span>{t.items.importCsv}</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportCsv}>
                <Download className="size-4" />
                <span>{t.items.exportCsv}</span>
              </DropdownMenuItem>
              {selectedIds.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handlePrintSelectedBarcodes}>
                    <Printer className="size-4" />
                    <span>{t.items.printBarcodes}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={handleDeleteSelected}
                  >
                    <Trash2 className="size-4" />
                    <span>{t.items.deleteSelected}</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {hasRequestError && (
        <p role="alert" className="text-sm text-destructive">
          {t.items.requestError}
        </p>
      )}

      {/* Bulk Selection Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-500/20 bg-blue-500/5 px-4 py-2.5 text-sm">
          <span className="font-medium text-blue-700 dark:text-blue-300">
            {selectedIds.length} {t.items.selectedCount}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds([])}
            >
              {t.items.clearSelection}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handlePrintSelectedBarcodes}
            >
              <Printer className="size-3.5" />
              {t.items.printBarcodes}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteSelected}
            >
              <Trash2 className="size-3.5" />
              {t.items.deleteSelected}
            </Button>
          </div>
        </div>
      )}

      {/* Main Items Table Card */}
      <Card className="gap-0 overflow-hidden py-0 shadow-xs">
        <CardHeader className="flex flex-col gap-3 border-b bg-card px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              {t.nav.items}
            </h2>
            <Badge className="h-5.5 rounded-full bg-blue-600 px-2.5 text-xs font-semibold text-white tabular-nums">
              {itemTotal}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center overflow-hidden rounded-lg border bg-background">
              {pageNumbers.map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`flex h-8 min-w-8 items-center justify-center px-2.5 text-xs font-medium tabular-nums transition-colors ${
                    safePage === page
                      ? "bg-blue-600 text-white"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                }
                className="flex h-8 min-w-8 items-center justify-center border-l px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                aria-label="Next page"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg"
                    aria-label={t.items.columns}
                  />
                }
              >
                <Settings className="size-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>{t.items.columns}</DropdownMenuLabel>
                  <DropdownMenuItem
                    onClick={() => toggleColumn("upc")}
                    className="justify-between"
                  >
                    <span>{t.items.upc}</span>
                    {visibleColumns.upc && (
                      <Check className="size-3.5 text-blue-600" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => toggleColumn("category")}
                    className="justify-between"
                  >
                    <span>{t.items.categoryFullPath}</span>
                    {visibleColumns.category && (
                      <Check className="size-3.5 text-blue-600" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => toggleColumn("costPrice")}
                    className="justify-between"
                  >
                    <span>{t.items.costPrice}</span>
                    {visibleColumns.costPrice && (
                      <Check className="size-3.5 text-blue-600" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => toggleColumn("sellingPrice")}
                    className="justify-between"
                  >
                    <span>{t.items.sellingPrice}</span>
                    {visibleColumns.sellingPrice && (
                      <Check className="size-3.5 text-blue-600" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => toggleColumn("quantity")}
                    className="justify-between"
                  >
                    <span>{t.items.quantity}</span>
                    {visibleColumns.quantity && (
                      <Check className="size-3.5 text-blue-600" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => toggleColumn("image")}
                    className="justify-between"
                  >
                    <span>{t.items.image}</span>
                    {visibleColumns.image && (
                      <Check className="size-3.5 text-blue-600" />
                    )}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-14 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Package className="size-5" />
              </div>
              <p className="text-sm font-semibold text-foreground">
                {t.items.emptyTitle}
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                {t.items.emptyDesc}
              </p>
              <Button
                size="sm"
                onClick={handleOpenCreate}
                className="mt-2 bg-blue-600 text-white hover:bg-blue-700"
              >
                <Plus className="size-4" />
                {t.items.newItem}
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/35 hover:bg-muted/35">
                  <TableHead className="w-12 pl-5">
                    <Checkbox
                      checked={allOnPageSelected}
                      onCheckedChange={(checked) =>
                        handleToggleAllOnPage(Boolean(checked))
                      }
                      aria-label="Select all items on this page"
                    />
                  </TableHead>
                  <TableHead className="w-32 text-xs font-semibold text-muted-foreground">
                    {t.items.actions}
                  </TableHead>
                  <TableHead className="text-xs font-semibold text-muted-foreground">
                    {t.items.name}
                  </TableHead>
                  {visibleColumns.upc && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.items.upc}
                    </TableHead>
                  )}
                  {visibleColumns.category && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.items.categoryFullPath}
                    </TableHead>
                  )}
                  {visibleColumns.costPrice && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.items.costPrice}
                    </TableHead>
                  )}
                  {visibleColumns.sellingPrice && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.items.sellingPrice}
                    </TableHead>
                  )}
                  {visibleColumns.quantity && (
                    <TableHead className="text-xs font-semibold text-muted-foreground">
                      {t.items.quantity}
                    </TableHead>
                  )}
                  {visibleColumns.image && (
                    <TableHead className="w-16 pr-5 text-right" />
                  )}
                </TableRow>
              </TableHeader>

              <TableBody>
                {items.map((item) => {
                  const isSelected = selectedIds.includes(item.id)
                  return (
                    <TableRow
                      key={item.id}
                      data-state={isSelected ? "selected" : undefined}
                      className="h-14"
                    >
                      <TableCell className="pl-5">
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) =>
                            handleToggleRow(item.id, Boolean(checked))
                          }
                          aria-label={`Select ${item.name}`}
                        />
                      </TableCell>

                      <TableCell>
                        <div className="inline-flex items-center overflow-hidden rounded-lg border bg-background shadow-2xs">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="h-7 px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                          >
                            {t.items.edit}
                          </button>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <button
                                  type="button"
                                  className="flex h-7 w-7 items-center justify-center border-l text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                  aria-label={`More actions for ${item.name}`}
                                />
                              }
                            >
                              <MoreHorizontal className="size-3.5" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-36">
                              <DropdownMenuItem
                                onClick={() => handleOpenEdit(item)}
                              >
                                <Pencil className="size-3.5" />
                                <span>{t.items.edit}</span>
                              </DropdownMenuItem>
                              {item.needsReview && (
                                <DropdownMenuItem
                                  onClick={async () => {
                                    try {
                                      await itemService.updateItem(item.id, {
                                        needsReview: false,
                                      })
                                      setRefreshKey((prev) => prev + 1)
                                      toast.add({
                                        type: "success",
                                        title: t.items.markedReviewed,
                                        description: item.name,
                                      })
                                    } catch (error) {
                                      console.error("Error marking reviewed:", error)
                                    }
                                  }}
                                >
                                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                                  <span>{t.items.markReviewed}</span>
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem
                                onClick={() => handleDuplicateItem(item)}
                              >
                                <Copy className="size-3.5" />
                                <span>{t.items.duplicate}</span>
                              </DropdownMenuItem>
                              {item.upc && (
                                <DropdownMenuItem
                                  onClick={() => handleOpenPrintDialog([item])}
                                >
                                  <Printer className="size-3.5" />
                                  <span>{t.items.printSticker}</span>
                                </DropdownMenuItem>
                              )}
                              {item.quantity !== null &&
                                item.quantity <= (item.lowStockThreshold ?? 5) && (
                                  <DropdownMenuItem
                                    onClick={() =>
                                      router.push(`/receiving?itemId=${item.id}`)
                                    }
                                  >
                                    <PackagePlus className="size-3.5" />
                                    <span>{t.items.restock}</span>
                                  </DropdownMenuItem>
                                )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() => handleDeleteItem(item.id)}
                              >
                                <Trash2 className="size-3.5" />
                                <span>{t.items.delete}</span>
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex flex-col items-start gap-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="font-medium text-blue-600 underline-offset-4 hover:underline dark:text-blue-400"
                            >
                              {item.name}
                            </button>
                            {item.needsReview && (
                              <Badge className="gap-1 rounded-full bg-amber-500/15 px-2 py-0 text-[10px] font-medium text-amber-700 ring-1 ring-amber-500/30 dark:text-amber-300">
                                <AlertTriangle className="size-2.5" />
                                {t.items.needsReview}
                              </Badge>
                            )}
                          </div>
                          {item.units && item.units.length > 1 && (
                            <div className="flex flex-wrap items-center gap-1">
                              {item.units
                                .filter((u) => !u.isBaseUnit)
                                .map((u) => (
                                  <Badge
                                    key={u.id ?? u.unitName}
                                    variant="outline"
                                    className="h-4.5 rounded px-1.5 text-[10px] font-normal text-muted-foreground tabular-nums"
                                  >
                                    {u.unitName} ×{u.conversionFactor}
                                  </Badge>
                                ))}
                            </div>
                          )}
                        </div>
                      </TableCell>

                      {visibleColumns.upc && (
                        <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                          {item.upc || (
                            <span className="font-sans text-muted-foreground/40">
                              —
                            </span>
                          )}
                        </TableCell>
                      )}

                      {visibleColumns.category && (
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className="rounded-md bg-muted/80 px-2 py-0.5 text-xs font-normal text-foreground"
                          >
                            {item.categoryFullPath}
                          </Badge>
                        </TableCell>
                      )}

                      {visibleColumns.costPrice && (
                        <TableCell
                          className={`tabular-nums ${
                            item.costPrice < 0
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-muted-foreground"
                          }`}
                        >
                          {formatCurrency(item.costPrice)}
                        </TableCell>
                      )}

                      {visibleColumns.sellingPrice && (
                        <TableCell className="font-medium text-foreground tabular-nums">
                          {formatCurrency(item.sellingPrice)}
                        </TableCell>
                      )}

                      {visibleColumns.quantity && (
                        <TableCell>
                          <QuickStockAdjustPopover
                            item={item}
                            onAdjust={handleQuickStockAdjust}
                          >
                            {renderQuantity(
                              item.quantity,
                              item.lowStockThreshold,
                              item.units,
                              item.baseUnit
                            )}
                          </QuickStockAdjustPopover>
                        </TableCell>
                      )}

                      {visibleColumns.image && (
                        <TableCell className="pr-5 text-right">
                          <div className="flex justify-end">
                            {(() => {
                              const resolvedUrl = resolveImageUrl(item.imageUrl)
                              if (resolvedUrl) {
                                return (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewItem({
                                        name: item.name,
                                        imageUrl: resolvedUrl,
                                        category: item.categoryFullPath,
                                        upc: item.upc,
                                      })
                                    }
                                    aria-label={`Preview image for ${item.name}`}
                                    className="group relative size-9 cursor-zoom-in overflow-hidden rounded-lg border transition-all hover:ring-2 hover:ring-blue-500/40 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={resolvedUrl}
                                      alt={item.name}
                                      className="size-full object-cover transition-transform duration-150 group-hover:scale-105"
                                    />
                                  </button>
                                )
                              }
                              if (item.imageTone) {
                                return (
                                  <div
                                    className={`flex size-9 items-center justify-center rounded-lg ${THUMBNAIL_TONES[item.imageTone]}`}
                                  >
                                    <Package className="size-4" />
                                  </div>
                                )
                              }
                              return (
                                <div className="flex size-9 items-center justify-center rounded-lg border bg-muted/40 text-muted-foreground/50">
                                  <ImageIcon className="size-4" />
                                </div>
                              )
                            })()}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
        </>
      )}

      <ItemFormDialog
        key={`${editingItem?.id ?? "new"}-${scannedUpc}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingItem={editingItem}
        initialUpc={scannedUpc}
        categories={categoryOptions}
        masterUnits={masterUnits}
        unitPresets={unitPresets}
        onMasterUnitCreated={(created) =>
          setMasterUnits((prev) =>
            prev.some((u) => u.id === created.id) ? prev : [...prev, created]
          )
        }
        onUnitPresetCreated={(created) =>
          setUnitPresets((prev) => [...prev, created])
        }
        onUnitPresetDeleted={(presetId) =>
          setUnitPresets((prev) => prev.filter((p) => p.id !== presetId))
        }
        onCategoryCreated={handleCategoryCreated}
        onSubmit={handleSaveItem}
      />

      <ItemImportDialog
        key={importDialogOpen ? "import-open" : "import-closed"}
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        categories={categoryOptions}
        onImported={() => {
          setCurrentPage(1)
          setRefreshKey((prev) => prev + 1)
        }}
      />

      <BarcodePrintDialog
        key={`${printTargets.map((i) => i.id).join(",")}-${printDialogOpen ? "print-open" : "print-closed"}`}
        open={printDialogOpen}
        onOpenChange={setPrintDialogOpen}
        items={printTargets}
      />

      <CategoryFormDialog
        key={categoryDialogOpen ? "category-open" : "category-closed"}
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        onCreated={handleCategoryCreated}
      />

      <Dialog
        open={Boolean(previewItem)}
        onOpenChange={(open) => {
          if (!open) setPreviewItem(null)
        }}
      >
        <DialogContent className="sm:max-w-lg">
          {previewItem && (
            <>
              <DialogHeader>
                <DialogTitle className="pr-6">{previewItem.name}</DialogTitle>
                {(previewItem.category || previewItem.upc) && (
                  <DialogDescription>
                    {[previewItem.category, previewItem.upc]
                      .filter(Boolean)
                      .join(" · ")}
                  </DialogDescription>
                )}
              </DialogHeader>
              <div className="flex items-center justify-center overflow-hidden rounded-lg border bg-muted/30 p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewItem.imageUrl}
                  alt={previewItem.name}
                  className="max-h-[70vh] w-auto max-w-full rounded-md object-contain"
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default ItemView
