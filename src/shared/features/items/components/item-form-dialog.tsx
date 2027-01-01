"use client"

import * as React from "react"
import {
  BookmarkPlus,
  Calculator,
  Check,
  Layers,
  Loader2,
  Package,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { toast } from "@/components/ui/toast"
import {
  itemService,
  type ItemUnitInput,
} from "@/src/shared/apis/services/item.service"
import {
  unitService,
  type MasterUnitRecord,
  type UnitPresetApiRecord,
} from "@/src/shared/apis/services/unit.service"
import { ImageUploadField } from "@/src/shared/components/customs/form/image-upload-field"
import { BarcodeSticker } from "@/src/shared/features/items/components/barcode-sticker"
import { BaseUnitCombobox } from "@/src/shared/features/items/components/base-unit-combobox"
import {
  ITEM_CATEGORIES,
  type PosItem,
} from "@/src/shared/features/items/data/item-data"
import { formatStockBreakdown } from "@/src/shared/features/items/utils/stock-breakdown"
import {
  getBuiltInUnitPresets,
  loadCustomUnitPresets,
  saveCustomUnitPreset,
  type UnitPreset,
} from "@/src/shared/features/items/utils/unit-presets"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

// Temporarily hide Packaging Units & Track Stock sections; set to true to re-enable
const SHOW_PACKAGING_UNITS_SECTION = false
const SHOW_TRACK_STOCK_SECTION = false

export interface ItemFormValues {
  name: string
  upc: string
  categoryFullPath: string
  baseUnit: string
  costPrice: number
  sellingPrice: number
  quantity: number | null
  lowStockThreshold: number
  imageUrl: string | null
  units: ItemUnitInput[]
}

interface ExtraUnitDraft {
  draftKey: string
  id?: string
  unitName: string
  conversionFactor: string
  barcode: string
  costPrice: string
  sellingPrice: string
  isDefaultSale: boolean
  isDefaultReceive: boolean
}

interface ItemFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingItem: PosItem | null
  initialUpc?: string
  categories: string[]
  masterUnits?: MasterUnitRecord[]
  unitPresets?: UnitPresetApiRecord[]
  onMasterUnitCreated?: (unit: MasterUnitRecord) => void
  onUnitPresetCreated?: (preset: UnitPresetApiRecord) => void
  onUnitPresetDeleted?: (presetId: string) => void
  onCategoryCreated?: (categoryLabel: string) => void
  onSubmit: (values: ItemFormValues) => Promise<void>
}

export function ItemFormDialog({
  open,
  onOpenChange,
  editingItem,
  initialUpc,
  categories,
  masterUnits = [],
  unitPresets = [],
  onMasterUnitCreated,
  onUnitPresetCreated,
  onCategoryCreated,
  onSubmit,
}: ItemFormDialogProps) {
  const { t, khrRate, locale } = useAppSettings()

  const editingCategory = editingItem?.categoryFullPath
  const categoryOptions = React.useMemo(() => {
    const base = categories.length > 0 ? categories : [...ITEM_CATEGORIES]
    const set = new Set(base)
    if (editingCategory) {
      set.add(editingCategory)
    }
    return Array.from(set)
  }, [categories, editingCategory])

  const [name, setName] = React.useState(editingItem?.name ?? "")
  const [upc, setUpc] = React.useState(editingItem?.upc ?? initialUpc ?? "")
  const [categoryFullPath, setCategoryFullPath] = React.useState<string>(
    editingItem?.categoryFullPath || categoryOptions[0] || ""
  )
  const [baseUnit, setBaseUnit] = React.useState(
    editingItem?.baseUnit ||
      editingItem?.units?.find((u) => u.isBaseUnit)?.unitName ||
      "pcs"
  )
  const safeKhrRate = khrRate > 0 ? khrRate : 4100
  const [priceCurrency, setPriceCurrency] = React.useState<"usd" | "khr">("khr")
  const isKhrPricing = priceCurrency === "khr"
  const [costPrice, setCostPrice] = React.useState(
    editingItem
      ? String(Math.round((Number(editingItem.costPrice) || 0) * safeKhrRate))
      : "0"
  )
  const [sellingPrice, setSellingPrice] = React.useState(
    editingItem
      ? String(Math.round((Number(editingItem.sellingPrice) || 0) * safeKhrRate))
      : "0"
  )

  const formatInputAmount = React.useCallback(
    (amount: number, currency: "usd" | "khr") => {
      if (!Number.isFinite(amount) || amount <= 0) return "0"
      return currency === "khr"
        ? String(Math.round(amount))
        : amount.toFixed(2)
    },
    []
  )

  const toUsdNumber = React.useCallback(
    (raw: string, currency: "usd" | "khr" = priceCurrency) => {
      const parsed = Number.parseFloat(raw)
      if (Number.isNaN(parsed) || parsed <= 0) return 0
      return currency === "khr"
        ? Number((parsed / safeKhrRate).toFixed(4))
        : Number(parsed.toFixed(4))
    },
    [priceCurrency, safeKhrRate]
  )

  const formatConvertedHint = React.useCallback(
    (raw: string) => {
      const parsed = Number.parseFloat(raw)
      if (Number.isNaN(parsed) || parsed <= 0) return null
      if (isKhrPricing) {
        return `≈ $${(parsed / safeKhrRate).toFixed(2)}`
      }
      return `≈ ${Math.round(parsed * safeKhrRate).toLocaleString("en-US")} ៛`
    },
    [isKhrPricing, safeKhrRate]
  )

  const handlePriceCurrencyChange = (nextCurrency: "usd" | "khr") => {
    if (nextCurrency === priceCurrency) return
    const convertStr = (raw: string) => {
      const parsed = Number.parseFloat(raw)
      if (Number.isNaN(parsed) || parsed <= 0) return raw === "" ? "" : "0"
      const converted =
        nextCurrency === "khr" ? parsed * safeKhrRate : parsed / safeKhrRate
      return formatInputAmount(converted, nextCurrency)
    }

    setCostPrice((prev) => convertStr(prev))
    setSellingPrice((prev) => convertStr(prev))
    setExtraUnits((prev) =>
      prev.map((u) => ({
        ...u,
        costPrice: convertStr(u.costPrice),
        sellingPrice: convertStr(u.sellingPrice),
      }))
    )
    setPriceCurrency(nextCurrency)
  }
  const [trackStock, setTrackStock] = React.useState(
    editingItem ? editingItem.quantity !== null : SHOW_TRACK_STOCK_SECTION
  )
  const [stockInputUnitKey, setStockInputUnitKey] =
    React.useState<string>("base")
  const [stockUnitQty, setStockUnitQty] = React.useState(
    editingItem && editingItem.quantity !== null
      ? String(editingItem.quantity)
      : ""
  )
  const [stockRemainderQty, setStockRemainderQty] = React.useState("")
  const [lowStockThreshold, setLowStockThreshold] = React.useState(
    String(editingItem?.lowStockThreshold ?? 5)
  )
  const [imageUrl, setImageUrl] = React.useState<string | null>(
    editingItem?.imageUrl ?? null
  )
  const [extraUnits, setExtraUnits] = React.useState<ExtraUnitDraft[]>(() =>
    (editingItem?.units ?? [])
      .filter((u) => !u.isBaseUnit)
      .map((u, idx) => ({
        draftKey: u.id ?? `existing-${idx}`,
        id: u.id,
        unitName: u.unitName,
        conversionFactor: String(u.conversionFactor),
        barcode: u.barcode ?? "",
        costPrice: String(Math.round((Number(u.costPrice) || 0) * safeKhrRate)),
        sellingPrice: String(Math.round((Number(u.sellingPrice) || 0) * safeKhrRate)),
        isDefaultSale: u.isDefaultSale,
        isDefaultReceive: u.isDefaultReceive,
      }))
  )
  const [generatingUnitKey, setGeneratingUnitKey] = React.useState<string | null>(
    null
  )
  const [submitError, setSubmitError] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [isGeneratingUpc, setIsGeneratingUpc] = React.useState(false)
  const [isAddingCategory, setIsAddingCategory] = React.useState(false)
  const [newCategoryName, setNewCategoryName] = React.useState("")
  const [isCreatingCategory, setIsCreatingCategory] = React.useState(false)
  const [customPresets, setCustomPresets] = React.useState<UnitPreset[]>(() =>
    loadCustomUnitPresets()
  )
  const [isSavingPreset, setIsSavingPreset] = React.useState(false)
  const [newPresetName, setNewPresetName] = React.useState("")

  const allUnitPresets = React.useMemo<UnitPreset[]>(() => {
    const raw: UnitPreset[] =
      unitPresets.length > 0
        ? unitPresets.map((p) => ({
            id: p.id,
            label: p.name,
            categoryName: p.categoryName ?? null,
            brandName: p.brandName ?? null,
            baseUnit: p.baseUnit ?? null,
            isCustom: true,
            units: p.units,
          }))
        : [...getBuiltInUnitPresets(locale), ...customPresets]

    const activeCat = categoryFullPath.trim().toLowerCase()
    if (!activeCat) return raw

    return [...raw].sort((a, b) => {
      const aCat = (a.categoryName ?? "").trim().toLowerCase()
      const bCat = (b.categoryName ?? "").trim().toLowerCase()
      const aRank =
        aCat && (aCat === activeCat || activeCat.includes(aCat))
          ? 0
          : !aCat
            ? 1
            : 2
      const bRank =
        bCat && (bCat === activeCat || activeCat.includes(bCat))
          ? 0
          : !bCat
            ? 1
            : 2
      if (aRank !== bRank) return aRank - bRank
      return a.label.localeCompare(b.label)
    })
  }, [categoryFullPath, customPresets, locale, unitPresets])

  const baseProfitInfo = React.useMemo(() => {
    const c = Number.parseFloat(costPrice)
    const s = Number.parseFloat(sellingPrice)
    if (Number.isNaN(c) || c <= 0) return null
    const safeS = Number.isNaN(s) ? 0 : s
    const profit = safeS - c
    const marginPct = (profit / c) * 100
    return { cost: c, sell: safeS, profit, marginPct }
  }, [costPrice, sellingPrice])

  const handleApplyMargin = (marginPercent: number) => {
    const c = Number.parseFloat(costPrice)
    if (Number.isNaN(c) || c <= 0) return
    const nextBaseSell = c * (1 + marginPercent / 100)
    setSellingPrice(formatInputAmount(nextBaseSell, priceCurrency))
    setExtraUnits((prev) =>
      prev.map((u) => {
        const factor = Math.max(2, Number.parseInt(u.conversionFactor, 10) || 1)
        const unitCost = Number.parseFloat(u.costPrice)
        const effectiveCost =
          !Number.isNaN(unitCost) && unitCost > 0 ? unitCost : c * factor
        return {
          ...u,
          sellingPrice: formatInputAmount(
            effectiveCost * (1 + marginPercent / 100),
            priceCurrency
          ),
        }
      })
    )
  }

  const activePresetValue = React.useMemo(() => {
    if (extraUnits.length === 0) return "none"
    const normalize = (
      list: Array<{ unitName: string; conversionFactor: number | string }>
    ) =>
      list
        .map(
          (u) =>
            `${u.unitName.trim().toLowerCase()}:${Number.parseInt(String(u.conversionFactor), 10) || 1}`
        )
        .sort()
        .join("|")

    const currentSig = normalize(extraUnits)
    const matched = allUnitPresets.find(
      (preset) => normalize(preset.units) === currentSig
    )
    return matched ? matched.id : "custom"
  }, [allUnitPresets, extraUnits])

  const handleSaveCurrentPreset = async () => {
    const label = newPresetName.trim()
    const validUnits = extraUnits
      .filter((u) => u.unitName.trim().length > 0)
      .map((u) => ({
        unitName: u.unitName.trim(),
        conversionFactor: Math.max(
          2,
          Number.parseInt(u.conversionFactor, 10) || 1
        ),
        isDefaultSale: u.isDefaultSale,
        isDefaultReceive: u.isDefaultReceive,
      }))
    if (!label || validUnits.length === 0) return

    try {
      const created = await unitService.createPreset({
        name: label,
        categoryName: categoryFullPath.trim() || null,
        baseUnit: baseUnit.trim() || null,
        units: validUnits,
      })
      onUnitPresetCreated?.(created)
    } catch {
      const updated = saveCustomUnitPreset(label, validUnits)
      setCustomPresets(updated)
    }

    setNewPresetName("")
    setIsSavingPreset(false)
    toast.add({
      type: "success",
      title: t.items.presetSaved,
      description: label,
    })
  }

  const selectedCategory = categoryFullPath || categoryOptions[0] || ""

  const handleCreateCategory = async () => {
    const trimmed = newCategoryName.trim()
    if (!trimmed || isCreatingCategory) return

    setIsCreatingCategory(true)
    try {
      const created = await itemService.createItemCategory({ name: trimmed })
      const createdLabel = created.fullPath || created.name
      onCategoryCreated?.(createdLabel)
      setCategoryFullPath(createdLabel)
      setNewCategoryName("")
      setIsAddingCategory(false)
      toast.add({
        type: "success",
        title: t.items.categoryCreated,
        description: createdLabel,
      })
    } catch (error) {
      console.error("Error creating category:", error)
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : t.items.categoryCreateError
      toast.add({
        type: "error",
        title: message,
      })
    } finally {
      setIsCreatingCategory(false)
    }
  }

  const handleGenerateUpc = async () => {
    if (isGeneratingUpc || isSubmitting) return

    setIsGeneratingUpc(true)
    try {
      const result = await itemService.generateItemUpc()
      setUpc(result.upc)
    } catch (error) {
      console.error("Error generating UPC:", error)
      toast.add({
        type: "error",
        title: t.items.generateUpcError,
      })
    } finally {
      setIsGeneratingUpc(false)
    }
  }

  const handleAddUnit = () => {
    const parsedBaseCost = Number.parseFloat(costPrice) || 0
    const parsedBaseSell = Number.parseFloat(sellingPrice) || 0
    const defaultFactor = extraUnits.length === 0 ? 12 : 6
    const defaultName = extraUnits.length === 0 ? "box" : "pack"
    setExtraUnits((prev) => [
      ...prev,
      {
        draftKey: `unit-${Date.now()}-${prev.length}`,
        unitName: defaultName,
        conversionFactor: String(defaultFactor),
        barcode: "",
        costPrice: formatInputAmount(parsedBaseCost * defaultFactor, priceCurrency),
        sellingPrice: formatInputAmount(parsedBaseSell * defaultFactor, priceCurrency),
        isDefaultSale: false,
        isDefaultReceive: prev.length === 0,
      },
    ])
  }

  const handleUpdateUnitDraft = (
    draftKey: string,
    patch: Partial<ExtraUnitDraft>
  ) => {
    setExtraUnits((prev) =>
      prev.map((u) => (u.draftKey === draftKey ? { ...u, ...patch } : u))
    )
  }

  const selectedStockExtraUnit = React.useMemo(() => {
    if (stockInputUnitKey === "base") return null
    return (
      extraUnits.find((u) => u.draftKey === stockInputUnitKey) ?? null
    )
  }, [extraUnits, stockInputUnitKey])

  const selectedStockFactor = React.useMemo(() => {
    if (!selectedStockExtraUnit) return 1
    return Math.max(
      2,
      Number.parseInt(selectedStockExtraUnit.conversionFactor, 10) || 1
    )
  }, [selectedStockExtraUnit])

  const computedTotalBaseQty = React.useMemo(() => {
    const unitNum = Math.max(0, Number.parseInt(stockUnitQty, 10) || 0)
    if (!selectedStockExtraUnit) return unitNum
    const remNum = Math.max(0, Number.parseInt(stockRemainderQty, 10) || 0)
    return unitNum * selectedStockFactor + remNum
  }, [
    selectedStockExtraUnit,
    selectedStockFactor,
    stockRemainderQty,
    stockUnitQty,
  ])

  const stockBreakdownPreview = React.useMemo(() => {
    if (!trackStock) return null
    const baseLabel = baseUnit.trim() || "pcs"
    const unitOptions = extraUnits
      .filter((u) => u.unitName.trim().length > 0)
      .map((u) => ({
        unitName: u.unitName.trim(),
        conversionFactor: Math.max(
          2,
          Number.parseInt(u.conversionFactor, 10) || 1
        ),
        isBaseUnit: false,
      }))
    return formatStockBreakdown(computedTotalBaseQty, unitOptions, baseLabel)
  }, [baseUnit, computedTotalBaseQty, extraUnits, trackStock])

  const handleStockUnitChange = (nextKey: string) => {
    const currentTotal = computedTotalBaseQty
    setStockInputUnitKey(nextKey)
    if (nextKey === "base") {
      setStockUnitQty(currentTotal > 0 ? String(currentTotal) : "")
      setStockRemainderQty("")
      return
    }
    const nextUnit = extraUnits.find((u) => u.draftKey === nextKey)
    const nextFactor = nextUnit
      ? Math.max(2, Number.parseInt(nextUnit.conversionFactor, 10) || 1)
      : 1
    const wholeUnits = Math.floor(currentTotal / nextFactor)
    const remainder = currentTotal % nextFactor
    setStockUnitQty(wholeUnits > 0 ? String(wholeUnits) : "")
    setStockRemainderQty(remainder > 0 ? String(remainder) : "")
  }

  const handleSelectUnitPreset = (value: string) => {
    if (value === "custom") return
    if (stockInputUnitKey !== "base") {
      const currentTotal = computedTotalBaseQty
      setStockInputUnitKey("base")
      setStockUnitQty(currentTotal > 0 ? String(currentTotal) : "")
      setStockRemainderQty("")
    }
    if (value === "none") {
      setExtraUnits([])
      return
    }
    const preset = allUnitPresets.find((p) => p.id === value)
    if (!preset) return
    if (preset.baseUnit?.trim()) {
      setBaseUnit(preset.baseUnit.trim())
    }
    const parsedBaseCost = Number.parseFloat(costPrice) || 0
    const parsedBaseSell = Number.parseFloat(sellingPrice) || 0
    setExtraUnits(
      preset.units.map((u, idx) => ({
        draftKey: `preset-${Date.now()}-${idx}`,
        unitName: u.unitName,
        conversionFactor: String(u.conversionFactor),
        barcode: "",
        costPrice: formatInputAmount(
          parsedBaseCost * u.conversionFactor,
          priceCurrency
        ),
        sellingPrice: formatInputAmount(
          parsedBaseSell * u.conversionFactor,
          priceCurrency
        ),
        isDefaultSale: Boolean(u.isDefaultSale),
        isDefaultReceive: Boolean(u.isDefaultReceive),
      }))
    )
  }

  const handleApplyUnitPricingToBase = (unit: ExtraUnitDraft) => {
    const factor = Math.max(
      2,
      Number.parseInt(unit.conversionFactor, 10) || 1
    )
    const unitCost = Number.parseFloat(unit.costPrice)
    const unitSell = Number.parseFloat(unit.sellingPrice)
    if (!Number.isNaN(unitCost) && unitCost > 0) {
      setCostPrice(formatInputAmount(unitCost / factor, priceCurrency))
    }
    if (!Number.isNaN(unitSell) && unitSell > 0) {
      setSellingPrice(formatInputAmount(unitSell / factor, priceCurrency))
    }
  }

  const handleRemoveUnitDraft = (draftKey: string) => {
    if (stockInputUnitKey === draftKey) {
      const currentTotal = computedTotalBaseQty
      setStockInputUnitKey("base")
      setStockUnitQty(currentTotal > 0 ? String(currentTotal) : "")
      setStockRemainderQty("")
    }
    setExtraUnits((prev) => prev.filter((u) => u.draftKey !== draftKey))
  }

  const handleGenerateUnitBarcode = async (draftKey: string) => {
    if (generatingUnitKey || isSubmitting) return
    setGeneratingUnitKey(draftKey)
    try {
      const result = await itemService.generateItemUpc()
      handleUpdateUnitDraft(draftKey, { barcode: result.upc })
    } catch (error) {
      console.error("Error generating unit barcode:", error)
      toast.add({
        type: "error",
        title: t.items.generateUpcError,
      })
    } finally {
      setGeneratingUnitKey(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!name.trim() || isSubmitting) return

    const parsedQty = trackStock ? computedTotalBaseQty : null
    const parsedThreshold = Number.parseInt(lowStockThreshold, 10)
    const normalizedBaseUnit = baseUnit.trim() || "pcs"
    const existingBaseUnit = editingItem?.units?.find((u) => u.isBaseUnit)
    const safeCost = toUsdNumber(costPrice)
    const safeSelling = toUsdNumber(sellingPrice)

    const unitsPayload: ItemUnitInput[] = [
      {
        ...(existingBaseUnit?.id ? { id: existingBaseUnit.id } : {}),
        unitName: normalizedBaseUnit,
        conversionFactor: 1,
        barcode: upc.trim() || null,
        costPrice: safeCost,
        sellingPrice: safeSelling,
        isBaseUnit: true,
        isDefaultSale: !extraUnits.some((u) => u.isDefaultSale),
        isDefaultReceive: !extraUnits.some((u) => u.isDefaultReceive),
      },
      ...extraUnits
        .filter((u) => u.unitName.trim().length > 0)
        .map((u) => {
          const factor = Math.max(
            2,
            Number.parseInt(u.conversionFactor, 10) || 1
          )
          const hasUnitCost = u.costPrice.trim() !== ""
          const hasUnitSell = u.sellingPrice.trim() !== ""
          return {
            ...(u.id ? { id: u.id } : {}),
            unitName: u.unitName.trim(),
            conversionFactor: factor,
            barcode: u.barcode.trim() || null,
            costPrice: hasUnitCost
              ? toUsdNumber(u.costPrice)
              : Number((safeCost * factor).toFixed(4)),
            sellingPrice: hasUnitSell
              ? toUsdNumber(u.sellingPrice)
              : Number((safeSelling * factor).toFixed(4)),
            isBaseUnit: false,
            isDefaultSale: u.isDefaultSale,
            isDefaultReceive: u.isDefaultReceive,
          }
        }),
    ]

    setSubmitError("")
    setIsSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        upc: upc.trim(),
        categoryFullPath: selectedCategory,
        baseUnit: normalizedBaseUnit,
        costPrice: safeCost,
        sellingPrice: safeSelling,
        quantity:
          parsedQty !== null && Number.isNaN(parsedQty) ? null : parsedQty,
        lowStockThreshold:
          Number.isNaN(parsedThreshold) || parsedThreshold < 0
            ? 5
            : parsedThreshold,
        imageUrl: imageUrl?.trim() || null,
        units: unitsPayload,
      })
      onOpenChange(false)
    } catch (error) {
      console.error("Error saving item:", error)
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : t.items.saveError
      setSubmitError(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {editingItem ? t.items.editTitle : t.items.createTitle}
          </DialogTitle>
          <DialogDescription>
            {editingItem ? t.items.editDesc : t.items.createDesc}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <ImageUploadField
            value={imageUrl}
            onChange={setImageUrl}
            folder="items"
            variant="square"
            label={t.items.image}
            disabled={isSubmitting}
          />

          <div className="grid gap-2">
            <Label htmlFor="item-name">{t.items.name}</Label>
            <Input
              id="item-name"
              placeholder={t.items.namePlaceholder}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="item-upc">{t.items.upc}</Label>
            <div className="flex items-center gap-2">
              <Input
                id="item-upc"
                placeholder={t.items.upcPlaceholder}
                value={upc}
                onChange={(e) => setUpc(e.target.value)}
                className="font-mono"
              />
              <Button
                type="button"
                variant="outline"
                disabled={isGeneratingUpc || isSubmitting}
                onClick={() => void handleGenerateUpc()}
                className="shrink-0 gap-1.5"
              >
                {isGeneratingUpc ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Sparkles className="size-3.5" />
                )}
                <span>{t.items.generateUpc}</span>
              </Button>
            </div>
            {upc.trim() && (
              <BarcodeSticker
                code={upc}
                itemName={name}
                price={toUsdNumber(sellingPrice).toFixed(2)}
                khrRate={khrRate}
                printLabel={t.items.printSticker}
              />
            )}
          </div>

          <div className="grid gap-2">
            <Label>{t.items.categoryLabel}</Label>
            <div className="flex items-center gap-2">
              <Select
                value={selectedCategory}
                onValueChange={(value) => {
                  if (value) setCategoryFullPath(value)
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting || isCreatingCategory}
                onClick={() => {
                  setIsAddingCategory((prev) => !prev)
                  setNewCategoryName("")
                }}
                className="shrink-0 gap-1.5"
              >
                <Plus className="size-3.5" />
                <span>{t.items.newCategory}</span>
              </Button>
            </div>
            {isAddingCategory && (
              <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-2">
                <Input
                  placeholder={t.items.categoryPlaceholder}
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      void handleCreateCategory()
                    }
                    if (e.key === "Escape") {
                      e.preventDefault()
                      setIsAddingCategory(false)
                      setNewCategoryName("")
                    }
                  }}
                  disabled={isCreatingCategory}
                  className="h-8 bg-background"
                  autoFocus
                />
                <Button
                  type="button"
                  size="icon-sm"
                  disabled={isCreatingCategory || !newCategoryName.trim()}
                  onClick={() => void handleCreateCategory()}
                  className="shrink-0 bg-blue-600 text-white hover:bg-blue-700"
                  aria-label={t.items.createCategory}
                >
                  {isCreatingCategory ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Check className="size-3.5" />
                  )}
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  disabled={isCreatingCategory}
                  onClick={() => {
                    setIsAddingCategory(false)
                    setNewCategoryName("")
                  }}
                  className="shrink-0"
                  aria-label={t.items.cancel}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            )}
          </div>

          <datalist id="item-form-master-units">
            {masterUnits.map((u) => (
              <option key={u.id} value={u.name} />
            ))}
          </datalist>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground tabular-nums">
                {t.sales.currency} (1$ = {safeKhrRate.toLocaleString("en-US")} ៛)
              </span>
              <div
                role="group"
                aria-label={t.sales.currency}
                className="inline-flex shrink-0 items-center rounded-lg border bg-muted/60 p-0.5"
              >
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handlePriceCurrencyChange("usd")}
                  aria-pressed={!isKhrPricing}
                  className={`h-6 rounded-md px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    !isKhrPricing
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  $ USD
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handlePriceCurrencyChange("khr")}
                  aria-pressed={isKhrPricing}
                  className={`h-6 rounded-md px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                    isKhrPricing
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  ៛ KHR
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="grid gap-2">
                <Label htmlFor="item-base-unit">{t.items.baseUnit}</Label>
                <BaseUnitCombobox
                  id="item-base-unit"
                  value={baseUnit}
                  onChange={setBaseUnit}
                  masterUnits={masterUnits}
                  onUnitCreated={onMasterUnitCreated}
                  disabled={isSubmitting}
                  placeholder={t.items.baseUnitPlaceholder}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="item-cost">
                  {t.items.costPrice} ({isKhrPricing ? "៛" : "$"})
                </Label>
                <Input
                  id="item-cost"
                  type="number"
                  step="any"
                  min={0}
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  className="tabular-nums"
                />
                {formatConvertedHint(costPrice) && (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {formatConvertedHint(costPrice)}
                  </span>
                )}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="item-selling">
                  {t.items.sellingPrice} ({isKhrPricing ? "៛" : "$"})
                </Label>
                <Input
                  id="item-selling"
                  type="number"
                  step="any"
                  min={0}
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  className="tabular-nums"
                />
                {formatConvertedHint(sellingPrice) && (
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {formatConvertedHint(sellingPrice)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Quick Margin & Profit Auto-Pricing */}
          {baseProfitInfo && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                  <TrendingUp className="size-3 text-emerald-600 dark:text-emerald-400" />
                  {t.items.quickMargin}:
                </span>
                {[10, 15, 20, 25, 30].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleApplyMargin(pct)}
                    className="rounded-md border bg-background px-1.5 py-0.5 text-[11px] font-medium text-foreground tabular-nums transition-colors hover:border-blue-500/50 hover:bg-blue-500/10 hover:text-blue-600 dark:hover:text-blue-400"
                  >
                    +{pct}%
                  </button>
                ))}
              </div>
              <span
                className={`text-[11px] font-medium tabular-nums ${
                  baseProfitInfo.profit > 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : baseProfitInfo.profit < 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-muted-foreground"
                }`}
              >
                {t.items.profitLabel}:{" "}
                {baseProfitInfo.profit >= 0 ? "+" : "-"}
                {isKhrPricing
                  ? `${Math.round(Math.abs(baseProfitInfo.profit)).toLocaleString("en-US")} ៛`
                  : `$${Math.abs(baseProfitInfo.profit).toFixed(2)}`}{" "}
                ({baseProfitInfo.marginPct >= 0 ? "+" : ""}
                {baseProfitInfo.marginPct.toFixed(0)}%)
              </span>
            </div>
          )}

          {/* Dynamic Packaging Units Editor */}
          {SHOW_PACKAGING_UNITS_SECTION && (
          <div className="space-y-3 rounded-xl border bg-muted/20 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Layers className="size-3.5 text-blue-600" />
                  <Label className="text-sm font-medium">
                    {t.items.packagingUnits}
                  </Label>
                  {extraUnits.length > 0 && (
                    <Badge
                      variant="secondary"
                      className="rounded-full px-2 py-0 text-[10px] tabular-nums"
                    >
                      +{extraUnits.length}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  {t.items.packagingUnitsDesc}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {extraUnits.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() => {
                      setIsSavingPreset((prev) => !prev)
                      setNewPresetName("")
                    }}
                    className="h-8 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    <BookmarkPlus className="size-3.5" />
                    <span className="hidden sm:inline">
                      {t.items.savePreset}
                    </span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={handleAddUnit}
                  className="shrink-0 gap-1"
                >
                  <Plus className="size-3.5" />
                  <span>{t.items.addUnit}</span>
                </Button>
              </div>
            </div>

            {isSavingPreset && extraUnits.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border bg-background p-2">
                <Input
                  placeholder={t.items.presetNamePlaceholder}
                  value={newPresetName}
                  onChange={(e) => setNewPresetName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      handleSaveCurrentPreset()
                    }
                    if (e.key === "Escape") {
                      e.preventDefault()
                      setIsSavingPreset(false)
                      setNewPresetName("")
                    }
                  }}
                  className="h-8 text-xs"
                  autoFocus
                />
                <Button
                  type="button"
                  size="icon-sm"
                  disabled={!newPresetName.trim()}
                  onClick={handleSaveCurrentPreset}
                  className="shrink-0 bg-blue-600 text-white hover:bg-blue-700"
                  aria-label={t.items.savePreset}
                >
                  <Check className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => {
                    setIsSavingPreset(false)
                    setNewPresetName("")
                  }}
                  className="shrink-0"
                  aria-label={t.items.cancel}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            )}

            {/* Unit Preset Dropdown Selector */}
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">
                {t.items.selectUnitPreset}
              </Label>
              <Select
                value={activePresetValue}
                onValueChange={(value) => {
                  if (value) handleSelectUnitPreset(value)
                }}
              >
                <SelectTrigger className="w-full bg-background">
                  <SelectValue>
                    {activePresetValue === "none"
                      ? t.items.presetNone
                      : activePresetValue === "custom"
                        ? t.items.presetCustom
                        : allUnitPresets.find((p) => p.id === activePresetValue)
                            ?.label ?? t.items.presetCustom}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t.items.presetNone}</SelectItem>
                  {allUnitPresets.map((preset) => {
                    const meta = [preset.categoryName, preset.brandName]
                      .filter(Boolean)
                      .join(" · ")
                    return (
                      <SelectItem key={preset.id} value={preset.id}>
                        {meta ? `[${meta}] ` : ""}
                        {preset.label}
                      </SelectItem>
                    )
                  })}
                  {activePresetValue === "custom" && (
                    <SelectItem value="custom">
                      {t.items.presetCustom}
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            {extraUnits.length === 0 ? (
              <p className="rounded-lg border border-dashed bg-background/60 px-3 py-2.5 text-center text-xs text-muted-foreground">
                {t.items.noExtraUnits}
              </p>
            ) : (
              <div className="space-y-2.5">
                {extraUnits.map((unit) => {
                  const factorNum = Math.max(
                    2,
                    Number.parseInt(unit.conversionFactor, 10) || 1
                  )
                  const baseLabel = baseUnit.trim() || "pcs"
                  const parsedUnitCost = Number.parseFloat(unit.costPrice)
                  const parsedUnitSell = Number.parseFloat(unit.sellingPrice)
                  const hasValidUnitCost =
                    !Number.isNaN(parsedUnitCost) && parsedUnitCost > 0
                  const hasValidUnitSell =
                    !Number.isNaN(parsedUnitSell) && parsedUnitSell > 0
                  const canCalcBase = hasValidUnitCost || hasValidUnitSell

                  return (
                    <div
                      key={unit.draftKey}
                      className="space-y-2.5 rounded-lg border bg-background p-3 shadow-2xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="outline"
                          className="rounded-md bg-blue-500/5 text-[11px] font-medium text-blue-600 tabular-nums dark:text-blue-400"
                        >
                          1 {unit.unitName.trim() || "?"} = {factorNum}{" "}
                          {baseLabel}
                        </Badge>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={isSubmitting}
                          onClick={() => handleRemoveUnitDraft(unit.draftKey)}
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={`Remove ${unit.unitName || "unit"}`}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="grid gap-1">
                          <Label className="text-[11px] text-muted-foreground">
                            {t.items.unitName}
                          </Label>
                          <Input
                            list="item-form-master-units"
                            placeholder={t.items.unitNamePlaceholder}
                            value={unit.unitName}
                            onChange={(e) => {
                              const nextName = e.target.value
                              const matched = masterUnits.find(
                                (m) =>
                                  m.name.toLowerCase() ===
                                  nextName.trim().toLowerCase()
                              )
                              handleUpdateUnitDraft(unit.draftKey, {
                                unitName: nextName,
                                ...(matched &&
                                matched.defaultConversionFactor > 1
                                  ? {
                                      conversionFactor: String(
                                        matched.defaultConversionFactor
                                      ),
                                    }
                                  : {}),
                              })
                            }}
                            className="h-8 text-xs"
                            required
                          />
                        </div>

                        <div className="grid gap-1">
                          <Label className="text-[11px] text-muted-foreground">
                            {t.items.conversionFactor}
                          </Label>
                          <Input
                            type="number"
                            min={2}
                            value={unit.conversionFactor}
                            onChange={(e) =>
                              handleUpdateUnitDraft(unit.draftKey, {
                                conversionFactor: e.target.value,
                              })
                            }
                            className="h-8 text-xs tabular-nums"
                            required
                          />
                        </div>

                        <div className="grid gap-1">
                          <Label className="text-[11px] text-muted-foreground">
                            {t.items.costPrice} ({isKhrPricing ? "៛" : "$"})
                          </Label>
                          <Input
                            type="number"
                            step="any"
                            min={0}
                            value={unit.costPrice}
                            onChange={(e) =>
                              handleUpdateUnitDraft(unit.draftKey, {
                                costPrice: e.target.value,
                              })
                            }
                            className="h-8 text-xs tabular-nums"
                          />
                        </div>

                        <div className="grid gap-1">
                          <Label className="text-[11px] text-muted-foreground">
                            {t.items.sellingPrice} ({isKhrPricing ? "៛" : "$"})
                          </Label>
                          <Input
                            type="number"
                            step="any"
                            min={0}
                            value={unit.sellingPrice}
                            onChange={(e) =>
                              handleUpdateUnitDraft(unit.draftKey, {
                                sellingPrice: e.target.value,
                              })
                            }
                            className="h-8 text-xs tabular-nums"
                          />
                        </div>
                      </div>

                      {canCalcBase && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-2.5 py-1.5 text-[11px]">
                          <span className="text-muted-foreground tabular-nums">
                            {hasValidUnitCost &&
                              `${t.items.costPrice}: ${
                                isKhrPricing
                                  ? `${Math.round(parsedUnitCost / factorNum).toLocaleString("en-US")} ៛`
                                  : `$${(parsedUnitCost / factorNum).toFixed(2)}`
                              }`}
                            {hasValidUnitCost && hasValidUnitSell && " · "}
                            {hasValidUnitSell &&
                              `${t.items.sellingPrice}: ${
                                isKhrPricing
                                  ? `${Math.round(parsedUnitSell / factorNum).toLocaleString("en-US")} ៛`
                                  : `$${(parsedUnitSell / factorNum).toFixed(2)}`
                              }`}
                            {" "}
                            ({t.items.perBaseUnit} {baseLabel})
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            disabled={isSubmitting}
                            onClick={() => handleApplyUnitPricingToBase(unit)}
                            className="h-6 gap-1 px-2 text-[11px] text-blue-600 hover:bg-blue-500/10 hover:text-blue-700 dark:text-blue-400"
                          >
                            <Calculator className="size-3" />
                            <span>{t.items.applyToBasePricing}</span>
                          </Button>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <Input
                          placeholder={t.items.unitBarcodePlaceholder}
                          value={unit.barcode}
                          onChange={(e) =>
                            handleUpdateUnitDraft(unit.draftKey, {
                              barcode: e.target.value,
                            })
                          }
                          className="h-8 font-mono text-xs"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={
                            generatingUnitKey !== null || isSubmitting
                          }
                          onClick={() =>
                            void handleGenerateUnitBarcode(unit.draftKey)
                          }
                          className="h-8 shrink-0 gap-1 px-2.5 text-xs"
                        >
                          {generatingUnitKey === unit.draftKey ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <Sparkles className="size-3" />
                          )}
                          <span>{t.items.generateUpc}</span>
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
          )}

          {/* Inventory & Stock Tracking */}
          {SHOW_TRACK_STOCK_SECTION && (
          <div className="space-y-3 rounded-xl border bg-muted/20 p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <Package className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <Label
                    htmlFor="item-track-stock"
                    className="cursor-pointer text-sm font-medium"
                  >
                    {t.items.trackStock}
                  </Label>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t.items.trackStockDesc}
                </p>
              </div>
              <Switch
                id="item-track-stock"
                checked={trackStock}
                onCheckedChange={setTrackStock}
                disabled={isSubmitting}
              />
            </div>

            {!trackStock ? (
              <p className="rounded-lg border border-dashed bg-background/60 px-3 py-2 text-xs text-muted-foreground">
                {t.items.untrackedStockHint}
              </p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="grid gap-1.5">
                    <Label className="text-xs text-muted-foreground">
                      {t.items.stockInputUnit}
                    </Label>
                    <Select
                      value={selectedStockExtraUnit ? stockInputUnitKey : "base"}
                      onValueChange={(val) => {
                        if (val) handleStockUnitChange(val)
                      }}
                    >
                      <SelectTrigger className="w-full bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="base">
                          {baseUnit.trim() || "pcs"} (×1)
                        </SelectItem>
                        {extraUnits
                          .filter((u) => u.unitName.trim().length > 0)
                          .map((u) => {
                            const f = Math.max(
                              2,
                              Number.parseInt(u.conversionFactor, 10) || 1
                            )
                            return (
                              <SelectItem key={u.draftKey} value={u.draftKey}>
                                {u.unitName.trim()} (×{f})
                              </SelectItem>
                            )
                          })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label
                      htmlFor="item-low-stock"
                      className="text-xs text-muted-foreground"
                    >
                      {t.items.lowStockThreshold} ({baseUnit.trim() || "pcs"})
                    </Label>
                    <Input
                      id="item-low-stock"
                      type="number"
                      min={0}
                      placeholder={t.items.lowStockThresholdPlaceholder}
                      value={lowStockThreshold}
                      onChange={(e) => setLowStockThreshold(e.target.value)}
                      className="bg-background tabular-nums"
                    />
                  </div>
                </div>

                <div
                  className={`grid gap-3 ${
                    selectedStockExtraUnit
                      ? "grid-cols-1 sm:grid-cols-2"
                      : "grid-cols-1"
                  }`}
                >
                  <div className="grid gap-1.5">
                    <Label
                      htmlFor="item-quantity"
                      className="text-xs text-muted-foreground"
                    >
                      {t.items.quantity} (
                      {selectedStockExtraUnit
                        ? selectedStockExtraUnit.unitName.trim()
                        : baseUnit.trim() || "pcs"}
                      )
                    </Label>
                    <Input
                      id="item-quantity"
                      type="number"
                      min={0}
                      placeholder="0"
                      value={stockUnitQty}
                      onChange={(e) => setStockUnitQty(e.target.value)}
                      className="bg-background tabular-nums"
                    />
                  </div>

                  {selectedStockExtraUnit && (
                    <div className="grid gap-1.5">
                      <Label
                        htmlFor="item-quantity-remainder"
                        className="text-xs text-muted-foreground"
                      >
                        + {t.items.extraBaseUnits} ({baseUnit.trim() || "pcs"})
                      </Label>
                      <Input
                        id="item-quantity-remainder"
                        type="number"
                        min={0}
                        placeholder="0"
                        value={stockRemainderQty}
                        onChange={(e) => setStockRemainderQty(e.target.value)}
                        className="bg-background tabular-nums"
                      />
                    </div>
                  )}
                </div>

                {stockBreakdownPreview && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs">
                    <span className="text-muted-foreground">
                      {t.items.totalInBaseUnit}
                    </span>
                    <div className="flex items-center gap-2 tabular-nums">
                      {stockBreakdownPreview.hasPackagingBreakdown && (
                        <Badge
                          variant="secondary"
                          className="rounded-md bg-blue-500/10 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300"
                        >
                          {stockBreakdownPreview.formatted}
                        </Badge>
                      )}
                      <span className="font-semibold text-foreground">
                        = {stockBreakdownPreview.baseFormatted}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          )}

          {submitError && (
            <p role="alert" className="text-sm text-destructive">
              {submitError}
            </p>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              {t.items.cancel}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {editingItem ? t.items.saveChanges : t.items.createItem}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
