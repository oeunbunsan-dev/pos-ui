"use client"

import * as React from "react"
import {
  Check,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Ruler,
  Trash2,
  X,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { toast } from "@/components/ui/toast"
import { itemService } from "@/src/shared/apis/services/item.service"
import {
  unitService,
  type MasterUnitRecord,
  type UnitPresetApiRecord,
  type UnitPresetEntryApi,
} from "@/src/shared/apis/services/unit.service"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface UnitsManagerViewProps {
  units: MasterUnitRecord[]
  presets: UnitPresetApiRecord[]
  categories?: string[]
  isLoading: boolean
  onUnitsChange: (units: MasterUnitRecord[]) => void
  onPresetsChange: (presets: UnitPresetApiRecord[]) => void
  onCategoryCreated?: (categoryName: string) => void
}

interface PresetRowDraft {
  key: string
  unitName: string
  conversionFactor: string
}

export function UnitsManagerView({
  units,
  presets,
  categories = [],
  isLoading,
  onUnitsChange,
  onPresetsChange,
  onCategoryCreated,
}: UnitsManagerViewProps) {
  const { t } = useAppSettings()

  // Unit form dialog state
  const [unitDialogOpen, setUnitDialogOpen] = React.useState(false)
  const [editingUnit, setEditingUnit] = React.useState<MasterUnitRecord | null>(
    null
  )
  const [unitName, setUnitName] = React.useState("")
  const [unitShortName, setUnitShortName] = React.useState("")
  const [unitFactor, setUnitFactor] = React.useState("1")
  const [unitDescription, setUnitDescription] = React.useState("")
  const [isSavingUnit, setIsSavingUnit] = React.useState(false)
  const [deletingUnitId, setDeletingUnitId] = React.useState<string | null>(
    null
  )

  // Preset form dialog state
  const [presetDialogOpen, setPresetDialogOpen] = React.useState(false)
  const [editingPreset, setEditingPreset] =
    React.useState<UnitPresetApiRecord | null>(null)
  const [presetName, setPresetName] = React.useState("")
  const [presetCategory, setPresetCategory] = React.useState("")
  const [presetBrand, setPresetBrand] = React.useState("")
  const [presetBaseUnit, setPresetBaseUnit] = React.useState("")
  const [presetDesc, setPresetDesc] = React.useState("")
  const [presetRows, setPresetRows] = React.useState<PresetRowDraft[]>([])
  const [presetCategoryFilter, setPresetCategoryFilter] = React.useState("all")
  const [isAddingCategory, setIsAddingCategory] = React.useState(false)
  const [newCategoryName, setNewCategoryName] = React.useState("")
  const [isCreatingCategory, setIsCreatingCategory] = React.useState(false)
  const [localCategories, setLocalCategories] = React.useState<string[]>([])
  const [isSavingPreset, setIsSavingPreset] = React.useState(false)
  const [deletingPresetId, setDeletingPresetId] = React.useState<string | null>(
    null
  )

  const presetCategoryTabs = React.useMemo(() => {
    const names = new Set<string>()
    for (const p of presets) {
      if (p.categoryName?.trim()) {
        names.add(p.categoryName.trim())
      }
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b))
  }, [presets])

  const categorySuggestions = React.useMemo(() => {
    const set = new Set<string>()
    for (const c of categories) {
      if (c.trim()) set.add(c.trim())
    }
    for (const c of localCategories) {
      if (c.trim()) set.add(c.trim())
    }
    for (const c of presetCategoryTabs) {
      set.add(c)
    }
    if (presetCategory.trim()) {
      set.add(presetCategory.trim())
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [categories, localCategories, presetCategory, presetCategoryTabs])

  const handleQuickCreateCategory = async () => {
    const trimmed = newCategoryName.trim()
    if (!trimmed || isCreatingCategory) return
    setIsCreatingCategory(true)
    try {
      const created = await itemService.createItemCategory({ name: trimmed })
      const createdLabel = created.fullPath || created.name
      setLocalCategories((prev) =>
        prev.includes(createdLabel) ? prev : [...prev, createdLabel]
      )
      onCategoryCreated?.(createdLabel)
      setPresetCategory(createdLabel)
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
      toast.add({ type: "error", title: message })
    } finally {
      setIsCreatingCategory(false)
    }
  }

  const filteredPresets = React.useMemo(() => {
    if (presetCategoryFilter === "all") return presets
    if (presetCategoryFilter === "general") {
      return presets.filter((p) => !p.categoryName?.trim())
    }
    return presets.filter(
      (p) =>
        (p.categoryName ?? "").trim().toLowerCase() ===
        presetCategoryFilter.toLowerCase()
    )
  }, [presetCategoryFilter, presets])

  const openCreateUnit = () => {
    setEditingUnit(null)
    setUnitName("")
    setUnitShortName("")
    setUnitFactor("1")
    setUnitDescription("")
    setUnitDialogOpen(true)
  }

  const openEditUnit = (u: MasterUnitRecord) => {
    setEditingUnit(u)
    setUnitName(u.name)
    setUnitShortName(u.shortName ?? "")
    setUnitFactor(String(u.defaultConversionFactor))
    setUnitDescription(u.description ?? "")
    setUnitDialogOpen(true)
  }

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!unitName.trim() || isSavingUnit) return
    setIsSavingUnit(true)
    try {
      const payload = {
        name: unitName.trim(),
        shortName: unitShortName.trim() || null,
        defaultConversionFactor: Math.max(
          1,
          Number.parseInt(unitFactor, 10) || 1
        ),
        description: unitDescription.trim() || null,
      }
      if (editingUnit) {
        const updated = await unitService.updateUnit(editingUnit.id, payload)
        onUnitsChange(
          units.map((existing) =>
            existing.id === updated.id ? updated : existing
          )
        )
        toast.add({
          type: "success",
          title: t.items.unitUpdated,
          description: updated.name,
        })
      } else {
        const created = await unitService.createUnit(payload)
        onUnitsChange([...units, created])
        toast.add({
          type: "success",
          title: t.items.unitCreated,
          description: created.name,
        })
      }
      setUnitDialogOpen(false)
    } catch (error) {
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : t.items.saveError
      toast.add({ type: "error", title: message })
    } finally {
      setIsSavingUnit(false)
    }
  }

  const handleDeleteUnit = async (u: MasterUnitRecord) => {
    if (deletingUnitId) return
    setDeletingUnitId(u.id)
    try {
      await unitService.deleteUnit(u.id)
      onUnitsChange(units.filter((existing) => existing.id !== u.id))
      toast.add({
        type: "success",
        title: t.items.unitDeleted,
        description: u.name,
      })
    } catch (error) {
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : t.items.saveError
      toast.add({ type: "error", title: message })
    } finally {
      setDeletingUnitId(null)
    }
  }

  const openCreatePreset = () => {
    setEditingPreset(null)
    setPresetName("")
    setPresetCategory(
      presetCategoryFilter !== "all" && presetCategoryFilter !== "general"
        ? presetCategoryFilter
        : ""
    )
    setIsAddingCategory(false)
    setNewCategoryName("")
    setPresetBrand("")
    setPresetBaseUnit(
      presetCategoryFilter.toLowerCase() === "engine oil" ? "can" : ""
    )
    setPresetDesc("")
    setPresetRows([
      {
        key: `row-${Date.now()}`,
        unitName: "កេស",
        conversionFactor:
          presetCategoryFilter.toLowerCase() === "engine oil" ? "24" : "12",
      },
    ])
    setPresetDialogOpen(true)
  }

  const openEditPreset = (p: UnitPresetApiRecord) => {
    setEditingPreset(p)
    setPresetName(p.name)
    setPresetCategory(p.categoryName ?? "")
    setIsAddingCategory(false)
    setNewCategoryName("")
    setPresetBrand(p.brandName ?? "")
    setPresetBaseUnit(p.baseUnit ?? "")
    setPresetDesc(p.description ?? "")
    setPresetRows(
      p.units.map((u, idx) => ({
        key: `row-${idx}-${u.unitName}`,
        unitName: u.unitName,
        conversionFactor: String(u.conversionFactor),
      }))
    )
    setPresetDialogOpen(true)
  }

  const handleAddPresetRow = () => {
    setPresetRows((prev) => [
      ...prev,
      { key: `row-${Date.now()}-${prev.length}`, unitName: "", conversionFactor: "6" },
    ])
  }

  const handleSavePreset = async (e: React.FormEvent) => {
    e.preventDefault()
    const validUnits: UnitPresetEntryApi[] = presetRows
      .filter((r) => r.unitName.trim().length > 0)
      .map((r, idx, arr) => ({
        unitName: r.unitName.trim(),
        conversionFactor: Math.max(2, Number.parseInt(r.conversionFactor, 10) || 2),
        isDefaultReceive: idx === arr.length - 1,
      }))
    if (!presetName.trim() || validUnits.length === 0 || isSavingPreset) return

    setIsSavingPreset(true)
    try {
      const payload = {
        name: presetName.trim(),
        categoryName: presetCategory.trim() || null,
        brandName: presetBrand.trim() || null,
        baseUnit: presetBaseUnit.trim() || null,
        description: presetDesc.trim() || null,
        units: validUnits,
      }
      if (editingPreset) {
        const updated = await unitService.updatePreset(editingPreset.id, payload)
        onPresetsChange(
          presets.map((existing) =>
            existing.id === updated.id ? updated : existing
          )
        )
        toast.add({
          type: "success",
          title: t.items.presetUpdated,
          description: updated.name,
        })
      } else {
        const created = await unitService.createPreset(payload)
        onPresetsChange([...presets, created])
        toast.add({
          type: "success",
          title: t.items.presetSaved,
          description: created.name,
        })
      }
      setPresetDialogOpen(false)
    } catch (error) {
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : t.items.saveError
      toast.add({ type: "error", title: message })
    } finally {
      setIsSavingPreset(false)
    }
  }

  const handleDeletePreset = async (p: UnitPresetApiRecord) => {
    if (deletingPresetId) return
    setDeletingPresetId(p.id)
    try {
      await unitService.deletePreset(p.id)
      onPresetsChange(presets.filter((existing) => existing.id !== p.id))
      toast.add({
        type: "success",
        title: t.items.presetDeleted,
        description: p.name,
      })
    } catch (error) {
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : t.items.saveError
      toast.add({ type: "error", title: message })
    } finally {
      setDeletingPresetId(null)
    }
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Master Units Card */}
      <Card className="rounded-xl border shadow-2xs lg:col-span-7">
        <CardHeader className="flex flex-row items-start justify-between gap-3 border-b pb-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Ruler className="size-4 text-blue-600" />
              <span>{t.items.masterUnitsTitle}</span>
              <Badge variant="secondary" className="rounded-full text-xs tabular-nums">
                {units.length}
              </Badge>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {t.items.masterUnitsDesc}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={openCreateUnit}
            className="shrink-0 gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
          >
            <Plus className="size-3.5" />
            <span>{t.items.newMasterUnit}</span>
          </Button>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : units.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {t.items.noUnitsYet}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="pl-5">{t.items.unitName}</TableHead>
                  <TableHead>{t.items.unitShortName}</TableHead>
                  <TableHead>{t.items.conversionFactor}</TableHead>
                  <TableHead>{t.items.unitDescription}</TableHead>
                  <TableHead className="w-24 pr-5 text-right" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {units.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="pl-5 font-medium">{u.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {u.shortName || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className="rounded-md text-xs tabular-nums"
                      >
                        ×{u.defaultConversionFactor}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground">
                      {u.description || "—"}
                    </TableCell>
                    <TableCell className="pr-5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => openEditUnit(u)}
                          aria-label={`Edit ${u.name}`}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          disabled={deletingUnitId === u.id}
                          onClick={() => void handleDeleteUnit(u)}
                          className="text-muted-foreground hover:text-destructive"
                          aria-label={`Delete ${u.name}`}
                        >
                          {deletingUnitId === u.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Shared Unit Presets Card */}
      <Card className="rounded-xl border shadow-2xs lg:col-span-5">
        <CardHeader className="flex flex-row items-start justify-between gap-3 border-b pb-4">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Layers className="size-4 text-emerald-600 dark:text-emerald-400" />
              <span>{t.items.sharedPresetsTitle}</span>
              <Badge variant="secondary" className="rounded-full text-xs tabular-nums">
                {presets.length}
              </Badge>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              {t.items.sharedPresetsDesc}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openCreatePreset}
            className="shrink-0 gap-1.5"
          >
            <Plus className="size-3.5" />
            <span>{t.items.newPreset}</span>
          </Button>
        </CardHeader>

        <CardContent className="space-y-3 p-4">
          {presetCategoryTabs.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPresetCategoryFilter("all")}
                className={`h-6 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                  presetCategoryFilter === "all"
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                All ({presets.length})
              </button>
              {presetCategoryTabs.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setPresetCategoryFilter(cat)}
                  className={`h-6 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                    presetCategoryFilter === cat
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {cat}
                </button>
              ))}
              {presets.some((p) => !p.categoryName?.trim()) && (
                <button
                  type="button"
                  onClick={() => setPresetCategoryFilter("general")}
                  className={`h-6 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
                    presetCategoryFilter === "general"
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  General
                </button>
              )}
            </div>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : filteredPresets.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              {t.items.noPresetsYet}
            </div>
          ) : (
            filteredPresets.map((preset) => (
              <div
                key={preset.id}
                className="space-y-2 rounded-xl border bg-muted/20 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {preset.name}
                      </p>
                      {preset.categoryName && (
                        <Badge className="h-4.5 rounded-full bg-blue-600/15 px-2 text-[10px] font-medium text-blue-700 dark:text-blue-300">
                          {preset.categoryName}
                        </Badge>
                      )}
                      {preset.brandName && (
                        <Badge
                          variant="secondary"
                          className="h-4.5 rounded-full px-2 text-[10px] font-medium"
                        >
                          {preset.brandName}
                        </Badge>
                      )}
                    </div>
                    {preset.description && (
                      <p className="text-xs text-muted-foreground">
                        {preset.description}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => openEditPreset(preset)}
                      aria-label={`Edit ${preset.name}`}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={deletingPresetId === preset.id}
                      onClick={() => void handleDeletePreset(preset)}
                      className="text-muted-foreground hover:text-destructive"
                      aria-label={`Delete ${preset.name}`}
                    >
                      {deletingPresetId === preset.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="size-3.5" />
                      )}
                    </Button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {preset.baseUnit && (
                    <Badge
                      variant="secondary"
                      className="rounded-md text-xs font-medium"
                    >
                      Base: {preset.baseUnit}
                    </Badge>
                  )}
                  {preset.units.map((u, idx) => (
                    <Badge
                      key={`${preset.id}-${idx}-${u.unitName}`}
                      variant="outline"
                      className="rounded-md bg-background text-xs font-medium tabular-nums"
                    >
                      1 {u.unitName} = {u.conversionFactor}{" "}
                      {preset.baseUnit || "base"}
                    </Badge>
                  ))}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Master Unit Dialog */}
      <Dialog open={unitDialogOpen} onOpenChange={setUnitDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingUnit ? t.items.editMasterUnit : t.items.newMasterUnit}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveUnit} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="master-unit-name">{t.items.unitName}</Label>
              <Input
                id="master-unit-name"
                placeholder={t.items.unitNamePlaceholder}
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="master-unit-short">
                  {t.items.unitShortName}
                </Label>
                <Input
                  id="master-unit-short"
                  placeholder={t.items.unitShortNamePlaceholder}
                  value={unitShortName}
                  onChange={(e) => setUnitShortName(e.target.value)}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="master-unit-factor">
                  {t.items.unitDefaultFactor}
                </Label>
                <Input
                  id="master-unit-factor"
                  type="number"
                  min={1}
                  value={unitFactor}
                  onChange={(e) => setUnitFactor(e.target.value)}
                  className="tabular-nums"
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="master-unit-desc">
                {t.items.unitDescription}
              </Label>
              <Input
                id="master-unit-desc"
                placeholder={t.items.unitDescriptionPlaceholder}
                value={unitDescription}
                onChange={(e) => setUnitDescription(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSavingUnit}
                onClick={() => setUnitDialogOpen(false)}
              >
                {t.items.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isSavingUnit || !unitName.trim()}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {isSavingUnit && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
                {editingUnit ? t.items.saveChanges : t.items.newMasterUnit}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Preset Dialog */}
      <Dialog open={presetDialogOpen} onOpenChange={setPresetDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingPreset ? t.items.editPreset : t.items.newPreset}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSavePreset} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="preset-name">{t.items.name}</Label>
              <Input
                id="preset-name"
                placeholder="e.g. Engine Oil — TOPO (24 cans/case)"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>{t.items.categoryLabel} (Optional)</Label>
                <div className="flex items-center gap-1.5">
                  <Select
                    value={presetCategory.trim() ? presetCategory : "__none__"}
                    onValueChange={(v) => {
                      if (!v || v === "__none__") {
                        setPresetCategory("")
                      } else {
                        setPresetCategory(v)
                      }
                    }}
                  >
                    <SelectTrigger className="w-full bg-background">
                      <SelectValue placeholder="All categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">
                        — None (All categories) —
                      </SelectItem>
                      {categorySuggestions.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {cat}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={isSavingPreset || isCreatingCategory}
                    onClick={() => {
                      setIsAddingCategory((prev) => !prev)
                      setNewCategoryName("")
                    }}
                    title={t.items.newCategory}
                    aria-label={t.items.newCategory}
                    className="size-9 shrink-0"
                  >
                    <Plus className="size-3.5" />
                  </Button>
                </div>
                {isAddingCategory && (
                  <div className="flex items-center gap-1.5 rounded-lg border bg-muted/30 p-1.5">
                    <Input
                      placeholder={t.items.categoryPlaceholder}
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          void handleQuickCreateCategory()
                        }
                        if (e.key === "Escape") {
                          e.preventDefault()
                          setIsAddingCategory(false)
                          setNewCategoryName("")
                        }
                      }}
                      disabled={isCreatingCategory}
                      className="h-7 bg-background text-xs"
                      autoFocus
                    />
                    <Button
                      type="button"
                      size="icon-xs"
                      disabled={isCreatingCategory || !newCategoryName.trim()}
                      onClick={() => void handleQuickCreateCategory()}
                      className="shrink-0 bg-blue-600 text-white hover:bg-blue-700"
                      aria-label={t.items.newCategory}
                    >
                      {isCreatingCategory ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <Check className="size-3" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="ghost"
                      disabled={isCreatingCategory}
                      onClick={() => {
                        setIsAddingCategory(false)
                        setNewCategoryName("")
                      }}
                      className="shrink-0"
                      aria-label={t.items.cancel}
                    >
                      <X className="size-3" />
                    </Button>
                  </div>
                )}
              </div>
              <div className="grid gap-2 self-start">
                <Label htmlFor="preset-brand">Brand (Optional)</Label>
                <Input
                  id="preset-brand"
                  placeholder="e.g. TOPO, Cosmic, Castrol"
                  value={presetBrand}
                  onChange={(e) => setPresetBrand(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-2">
                <Label htmlFor="preset-base-unit">Base Unit (Optional)</Label>
                <Input
                  id="preset-base-unit"
                  list="preset-base-unit-options"
                  placeholder="e.g. can, bottle, pcs"
                  value={presetBaseUnit}
                  onChange={(e) => setPresetBaseUnit(e.target.value)}
                />
                <datalist id="preset-base-unit-options">
                  {units
                    .filter((u) => u.defaultConversionFactor === 1)
                    .map((u) => (
                      <option key={u.id} value={u.name} />
                    ))}
                </datalist>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="preset-desc">{t.items.unitDescription}</Label>
                <Input
                  id="preset-desc"
                  placeholder={t.items.unitDescriptionPlaceholder}
                  value={presetDesc}
                  onChange={(e) => setPresetDesc(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t.items.packagingUnits}
                </Label>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={handleAddPresetRow}
                  className="gap-1"
                >
                  <Plus className="size-3" />
                  <span>{t.items.addUnit}</span>
                </Button>
              </div>

              <datalist id="master-units-datalist">
                {units.map((u) => (
                  <option key={u.id} value={u.name} />
                ))}
              </datalist>

              <div className="space-y-2">
                {presetRows.map((row) => (
                  <div key={row.key} className="flex items-center gap-2">
                    <Input
                      list="master-units-datalist"
                      placeholder={t.items.unitNamePlaceholder}
                      value={row.unitName}
                      onChange={(e) => {
                        const val = e.target.value
                        const matched = units.find(
                          (u) => u.name.toLowerCase() === val.trim().toLowerCase()
                        )
                        setPresetRows((prev) =>
                          prev.map((r) =>
                            r.key === row.key
                              ? {
                                  ...r,
                                  unitName: val,
                                  ...(matched && matched.defaultConversionFactor > 1
                                    ? {
                                        conversionFactor: String(
                                          matched.defaultConversionFactor
                                        ),
                                      }
                                    : {}),
                                }
                              : r
                          )
                        )
                      }}
                      className="h-8 text-xs"
                      required
                    />
                    <Input
                      type="number"
                      min={2}
                      value={row.conversionFactor}
                      onChange={(e) =>
                        setPresetRows((prev) =>
                          prev.map((r) =>
                            r.key === row.key
                              ? { ...r, conversionFactor: e.target.value }
                              : r
                          )
                        )
                      }
                      className="h-8 w-24 shrink-0 text-xs tabular-nums"
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={presetRows.length <= 1}
                      onClick={() =>
                        setPresetRows((prev) =>
                          prev.filter((r) => r.key !== row.key)
                        )
                      }
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isSavingPreset}
                onClick={() => setPresetDialogOpen(false)}
              >
                {t.items.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isSavingPreset || !presetName.trim()}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {isSavingPreset && (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                )}
                {editingPreset ? t.items.saveChanges : t.items.savePreset}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
