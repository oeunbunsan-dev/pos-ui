"use client"

import * as React from "react"
import { Check, Loader2, Plus, Sparkles, X } from "lucide-react"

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
import { toast } from "@/components/ui/toast"
import { itemService } from "@/src/shared/apis/services/item.service"
import { ImageUploadField } from "@/src/shared/components/customs/form/image-upload-field"
import { BarcodeSticker } from "@/src/shared/features/items/components/barcode-sticker"
import {
  ITEM_CATEGORIES,
  type PosItem,
} from "@/src/shared/features/items/data/item-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

export interface ItemFormValues {
  name: string
  upc: string
  categoryFullPath: string
  costPrice: number
  sellingPrice: number
  quantity: number | null
  lowStockThreshold: number
  imageUrl: string | null
}

interface ItemFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingItem: PosItem | null
  initialUpc?: string
  categories: string[]
  onCategoryCreated?: (categoryLabel: string) => void
  onSubmit: (values: ItemFormValues) => Promise<void>
}

export function ItemFormDialog({
  open,
  onOpenChange,
  editingItem,
  initialUpc,
  categories,
  onCategoryCreated,
  onSubmit,
}: ItemFormDialogProps) {
  const { t } = useAppSettings()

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
  const [costPrice, setCostPrice] = React.useState(
    editingItem ? String(editingItem.costPrice) : "0"
  )
  const [sellingPrice, setSellingPrice] = React.useState(
    editingItem ? String(editingItem.sellingPrice) : "0"
  )
  const [quantity, setQuantity] = React.useState(
    editingItem && editingItem.quantity !== null
      ? String(editingItem.quantity)
      : ""
  )
  const [lowStockThreshold, setLowStockThreshold] = React.useState(
    String(editingItem?.lowStockThreshold ?? 5)
  )
  const [imageUrl, setImageUrl] = React.useState<string | null>(
    editingItem?.imageUrl ?? null
  )
  const [submitError, setSubmitError] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [isGeneratingUpc, setIsGeneratingUpc] = React.useState(false)
  const [isAddingCategory, setIsAddingCategory] = React.useState(false)
  const [newCategoryName, setNewCategoryName] = React.useState("")
  const [isCreatingCategory, setIsCreatingCategory] = React.useState(false)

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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!name.trim() || isSubmitting) return

    const parsedCost = Number.parseFloat(costPrice)
    const parsedSelling = Number.parseFloat(sellingPrice)
    const parsedQty =
      quantity.trim() === "" ? null : Number.parseInt(quantity, 10)
    const parsedThreshold = Number.parseInt(lowStockThreshold, 10)

    setSubmitError("")
    setIsSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        upc: upc.trim(),
        categoryFullPath: selectedCategory,
        costPrice: Number.isNaN(parsedCost) ? 0 : parsedCost,
        sellingPrice: Number.isNaN(parsedSelling) ? 0 : parsedSelling,
        quantity:
          parsedQty !== null && Number.isNaN(parsedQty) ? null : parsedQty,
        lowStockThreshold:
          Number.isNaN(parsedThreshold) || parsedThreshold < 0
            ? 5
            : parsedThreshold,
        imageUrl: imageUrl?.trim() || null,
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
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
                price={sellingPrice}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="item-cost">{t.items.costPrice} ($)</Label>
              <Input
                id="item-cost"
                type="number"
                step="0.01"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                className="tabular-nums"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="item-selling">{t.items.sellingPrice} ($)</Label>
              <Input
                id="item-selling"
                type="number"
                step="0.01"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="item-quantity">{t.items.quantity}</Label>
              <Input
                id="item-quantity"
                type="number"
                min={0}
                placeholder={t.items.quantityPlaceholder}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="tabular-nums"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="item-low-stock">
                {t.items.lowStockThreshold}
              </Label>
              <Input
                id="item-low-stock"
                type="number"
                min={0}
                placeholder={t.items.lowStockThresholdPlaceholder}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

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
