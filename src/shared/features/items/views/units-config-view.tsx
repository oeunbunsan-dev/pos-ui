"use client"

import * as React from "react"
import {
  CheckCircle2,
  Layers,
  Loader2,
  Package,
  Search,
  Sparkles,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
  type ItemApiRecord,
  type ItemUnitInput,
} from "@/src/shared/apis/services/item.service"
import {
  unitService,
  type MasterUnitRecord,
  type UnitPresetApiRecord,
} from "@/src/shared/apis/services/unit.service"
import { UnitsManagerView } from "@/src/shared/features/items/components/units-manager-view"

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function buildPresetUnitsPayload(
  item: ItemApiRecord,
  preset: UnitPresetApiRecord
): { baseUnit: string; units: ItemUnitInput[] } {
  const baseUnit = preset.baseUnit?.trim() || item.baseUnit?.trim() || "pcs"
  const safeCost = Number(item.costPrice) || 0
  const safeSelling = Number(item.sellingPrice) || 0
  const existingBase = item.units?.find((u) => u.isBaseUnit)

  const units: ItemUnitInput[] = [
    {
      ...(existingBase?.id ? { id: existingBase.id } : {}),
      unitName: baseUnit,
      conversionFactor: 1,
      barcode: item.upc?.trim() || null,
      costPrice: safeCost,
      sellingPrice: safeSelling,
      isBaseUnit: true,
      isDefaultSale: !preset.units.some((u) => u.isDefaultSale),
      isDefaultReceive: !preset.units.some((u) => u.isDefaultReceive),
    },
    ...preset.units.map((u) => {
      const factor = Math.max(2, Math.floor(u.conversionFactor))
      return {
        unitName: u.unitName.trim(),
        conversionFactor: factor,
        barcode: null,
        costPrice: roundMoney(safeCost * factor),
        sellingPrice: roundMoney(safeSelling * factor),
        isBaseUnit: false,
        isDefaultSale: Boolean(u.isDefaultSale),
        isDefaultReceive: Boolean(u.isDefaultReceive),
      }
    }),
  ]

  return { baseUnit, units }
}

export function UnitsConfigView() {
  const [units, setUnits] = React.useState<MasterUnitRecord[]>([])
  const [presets, setPresets] = React.useState<UnitPresetApiRecord[]>([])
  const [categories, setCategories] = React.useState<string[]>([])
  const [items, setItems] = React.useState<ItemApiRecord[]>([])
  const [isLoadingUnits, setIsLoadingUnits] = React.useState(true)
  const [isLoadingItems, setIsLoadingItems] = React.useState(true)

  const [itemSearch, setItemSearch] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState("all")
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set())
  const [bulkPresetId, setBulkPresetId] = React.useState("")
  const [isApplyingBulk, setIsApplyingBulk] = React.useState(false)
  const [applyingItemId, setApplyingItemId] = React.useState<string | null>(
    null
  )

  React.useEffect(() => {
    let cancelled = false

    Promise.all([unitService.listUnits(), unitService.listPresets()])
      .then(([unitsList, presetsList]) => {
        if (cancelled) return
        setUnits(unitsList)
        setPresets(presetsList)
        if (presetsList.length > 0) {
          setBulkPresetId((prev) => prev || presetsList[0]!.id)
        }
      })
      .catch((error) => {
        console.error("Failed to load units & presets:", error)
      })
      .finally(() => {
        if (!cancelled) setIsLoadingUnits(false)
      })

    Promise.allSettled([
      itemService.listItems({ limit: 500 }),
      itemService.listItemCategories(),
    ])
      .then(([itemsRes, catsRes]) => {
        if (cancelled) return
        if (itemsRes.status === "fulfilled") {
          setItems(itemsRes.value.data)
        }
        if (catsRes.status === "fulfilled") {
          setCategories(
            catsRes.value
              .map((c) => c.fullPath || c.name)
              .filter(Boolean)
          )
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingItems(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const allItemCategories = React.useMemo(() => {
    const set = new Set<string>(categories)
    for (const item of items) {
      if (item.categoryFullPath?.trim()) {
        set.add(item.categoryFullPath.trim())
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [categories, items])

  const filteredItems = React.useMemo(() => {
    const q = itemSearch.trim().toLowerCase()
    return items.filter((item) => {
      if (
        categoryFilter !== "all" &&
        item.categoryFullPath.trim().toLowerCase() !==
          categoryFilter.toLowerCase()
      ) {
        return false
      }
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        (item.upc ?? "").toLowerCase().includes(q) ||
        item.categoryFullPath.toLowerCase().includes(q)
      )
    })
  }, [categoryFilter, itemSearch, items])

  const allVisibleSelected =
    filteredItems.length > 0 &&
    filteredItems.every((item) => selectedIds.has(item.id))

  const toggleSelectAllVisible = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      for (const item of filteredItems) {
        if (checked) next.add(item.id)
        else next.delete(item.id)
      }
      return next
    })
  }

  const toggleSelectOne = (itemId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(itemId)
      else next.delete(itemId)
      return next
    })
  }

  const applyPresetToItem = async (
    item: ItemApiRecord,
    preset: UnitPresetApiRecord
  ): Promise<ItemApiRecord> => {
    const payload = buildPresetUnitsPayload(item, preset)
    return itemService.updateItem(item.id, {
      baseUnit: payload.baseUnit,
      units: payload.units,
    })
  }

  const handleApplySingleItem = async (
    item: ItemApiRecord,
    presetId: string
  ) => {
    const preset = presets.find((p) => p.id === presetId)
    if (!preset || applyingItemId) return
    setApplyingItemId(item.id)
    try {
      const updated = await applyPresetToItem(item, preset)
      setItems((prev) =>
        prev.map((existing) => (existing.id === updated.id ? updated : existing))
      )
      toast.add({
        type: "success",
        title: `Applied "${preset.name}"`,
        description: item.name,
      })
    } catch (error) {
      console.error("Failed to apply unit preset:", error)
      toast.add({
        type: "error",
        title: "Failed to apply preset",
        description: item.name,
      })
    } finally {
      setApplyingItemId(null)
    }
  }

  const handleApplyBulk = async () => {
    const preset = presets.find((p) => p.id === bulkPresetId)
    if (!preset || selectedIds.size === 0 || isApplyingBulk) return

    const targets = items.filter((item) => selectedIds.has(item.id))
    if (targets.length === 0) return

    setIsApplyingBulk(true)
    try {
      const results = await Promise.allSettled(
        targets.map((item) => applyPresetToItem(item, preset))
      )
      const updatedById = new Map<string, ItemApiRecord>()
      let succeeded = 0
      let failed = 0
      for (const res of results) {
        if (res.status === "fulfilled") {
          updatedById.set(res.value.id, res.value)
          succeeded += 1
        } else {
          failed += 1
        }
      }

      if (updatedById.size > 0) {
        setItems((prev) =>
          prev.map((item) => updatedById.get(item.id) ?? item)
        )
      }

      setSelectedIds(new Set())
      toast.add({
        type: failed === 0 ? "success" : "warning",
        title: `Applied "${preset.name}" to ${succeeded} item${succeeded === 1 ? "" : "s"}`,
        description:
          failed > 0 ? `${failed} item(s) could not be updated.` : undefined,
      })
    } finally {
      setIsApplyingBulk(false)
    }
  }

  const formatPresetLabel = (preset: UnitPresetApiRecord) => {
    const meta = [preset.categoryName, preset.brandName]
      .filter(Boolean)
      .join(" · ")
    return meta ? `[${meta}] ${preset.name}` : preset.name
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Master Units + Category/Brand Presets Manager */}
      <UnitsManagerView
        units={units}
        presets={presets}
        categories={allItemCategories}
        isLoading={isLoadingUnits}
        onUnitsChange={setUnits}
        onPresetsChange={(next) => {
          setPresets(next)
          if (next.length > 0 && !next.some((p) => p.id === bulkPresetId)) {
            setBulkPresetId(next[0]!.id)
          }
        }}
        onCategoryCreated={(catName) => {
          setCategories((prev) =>
            prev.includes(catName) ? prev : [...prev, catName]
          )
        }}
      />

      {/* Dynamic Item Unit Assignment */}
      <Card className="gap-0 overflow-hidden rounded-xl border py-0 shadow-2xs">
        <CardHeader className="flex flex-col gap-3 border-b px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Sparkles className="size-4 text-blue-600" />
              <span>Assign Unit Presets to Items</span>
              <Badge
                variant="secondary"
                className="rounded-full text-xs tabular-nums"
              >
                {filteredItems.length}
              </Badge>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Filter items by category (e.g. Engine Oil) and apply any
              brand/case conversion rule to one or many items at once.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={bulkPresetId}
              disabled={presets.length === 0 || isApplyingBulk}
              onValueChange={(v) => {
                if (v) setBulkPresetId(v)
              }}
            >
              <SelectTrigger className="h-8 w-64 bg-background text-xs">
                <SelectValue placeholder="Choose a preset..." />
              </SelectTrigger>
              <SelectContent>
                {presets.map((preset) => (
                  <SelectItem key={preset.id} value={preset.id}>
                    {formatPresetLabel(preset)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              type="button"
              size="sm"
              disabled={
                !bulkPresetId || selectedIds.size === 0 || isApplyingBulk
              }
              onClick={() => void handleApplyBulk()}
              className="h-8 gap-1.5 bg-blue-600 text-xs text-white hover:bg-blue-700"
            >
              {isApplyingBulk ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="size-3.5" />
              )}
              <span>Apply to Selected ({selectedIds.size})</span>
            </Button>
          </div>
        </CardHeader>

        <div className="flex flex-wrap items-center gap-2.5 border-b bg-muted/20 px-5 py-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={itemSearch}
              onChange={(e) => setItemSearch(e.target.value)}
              placeholder="Search item name or barcode..."
              className="h-8 bg-background pl-8 text-xs"
            />
          </div>

          <Select
            value={categoryFilter}
            onValueChange={(v) => {
              if (v) setCategoryFilter(v)
            }}
          >
            <SelectTrigger className="h-8 w-52 bg-background text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {allItemCategories.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {selectedIds.size > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
              className="h-8 text-xs text-muted-foreground"
            >
              Clear selection
            </Button>
          )}
        </div>

        <CardContent className="p-0">
          {isLoadingItems ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center text-muted-foreground">
              <Package className="size-6 opacity-50" />
              <p className="text-sm">No matching items found.</p>
            </div>
          ) : (
            <div className="max-h-[480px] overflow-auto">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-muted/80 backdrop-blur-xs">
                  <TableRow>
                    <TableHead className="w-10 pl-5">
                      <Checkbox
                        checked={allVisibleSelected}
                        onCheckedChange={(checked) =>
                          toggleSelectAllVisible(Boolean(checked))
                        }
                        aria-label="Select all visible items"
                      />
                    </TableHead>
                    <TableHead className="min-w-[200px] text-xs font-semibold">
                      Item
                    </TableHead>
                    <TableHead className="w-40 text-xs font-semibold">
                      Category
                    </TableHead>
                    <TableHead className="min-w-[220px] text-xs font-semibold">
                      Current Units
                    </TableHead>
                    <TableHead className="w-28 text-right text-xs font-semibold">
                      Base Price
                    </TableHead>
                    <TableHead className="w-56 pr-5 text-right text-xs font-semibold">
                      Quick Apply Preset
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item) => {
                    const isChecked = selectedIds.has(item.id)
                    const extraUnits = (item.units ?? []).filter(
                      (u) => !u.isBaseUnit
                    )
                    const baseUnitLabel = item.baseUnit || "pcs"
                    const baseSell = Number(item.sellingPrice) || 0

                    return (
                      <TableRow key={item.id}>
                        <TableCell className="pl-5">
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={(checked) =>
                              toggleSelectOne(item.id, Boolean(checked))
                            }
                            aria-label={`Select ${item.name}`}
                          />
                        </TableCell>
                        <TableCell>
                          <p className="text-sm font-medium text-foreground">
                            {item.name}
                          </p>
                          {item.upc && (
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {item.upc}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className="rounded-full text-[11px] font-normal"
                          >
                            {item.categoryFullPath}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1">
                            <Badge
                              variant="outline"
                              className="rounded-md bg-muted/40 text-[11px] font-medium"
                            >
                              Base: {baseUnitLabel}
                            </Badge>
                            {extraUnits.length === 0 ? (
                              <span className="text-[11px] text-muted-foreground">
                                Single unit only
                              </span>
                            ) : (
                              extraUnits.map((u) => (
                                <Badge
                                  key={u.id}
                                  className="gap-1 rounded-md bg-blue-600/10 text-[11px] font-medium text-blue-700 tabular-nums dark:text-blue-300"
                                >
                                  <Layers className="size-2.5" />
                                  1 {u.unitName} = {u.conversionFactor}{" "}
                                  {baseUnitLabel}
                                </Badge>
                              ))
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-medium tabular-nums">
                          ${baseSell.toFixed(2)} / {baseUnitLabel}
                        </TableCell>
                        <TableCell className="pr-5 text-right">
                          {applyingItemId === item.id ? (
                            <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Loader2 className="size-3.5 animate-spin" />
                              <span>Applying...</span>
                            </div>
                          ) : (
                            <Select
                              value=""
                              disabled={presets.length === 0}
                              onValueChange={(presetId) => {
                                if (presetId) {
                                  void handleApplySingleItem(item, presetId)
                                }
                              }}
                            >
                              <SelectTrigger className="ml-auto h-7 w-52 bg-background text-xs">
                                <SelectValue placeholder="Apply preset..." />
                              </SelectTrigger>
                              <SelectContent>
                                {presets.map((preset) => (
                                  <SelectItem key={preset.id} value={preset.id}>
                                    {formatPresetLabel(preset)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default UnitsConfigView
