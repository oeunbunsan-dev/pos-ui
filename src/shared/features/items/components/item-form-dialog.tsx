"use client"

import * as React from "react"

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
}

interface ItemFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingItem: PosItem | null
  onSubmit: (values: ItemFormValues) => Promise<void>
}

export function ItemFormDialog({
  open,
  onOpenChange,
  editingItem,
  onSubmit,
}: ItemFormDialogProps) {
  const { t } = useAppSettings()

  const [name, setName] = React.useState(editingItem?.name ?? "")
  const [upc, setUpc] = React.useState(editingItem?.upc ?? "")
  const [categoryFullPath, setCategoryFullPath] = React.useState<string>(
    editingItem?.categoryFullPath || ITEM_CATEGORIES[0]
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
  const [submitError, setSubmitError] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!name.trim() || isSubmitting) return

    const parsedCost = Number.parseFloat(costPrice)
    const parsedSelling = Number.parseFloat(sellingPrice)
    const parsedQty =
      quantity.trim() === "" ? null : Number.parseInt(quantity, 10)

    setSubmitError("")
    setIsSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        upc: upc.trim(),
        categoryFullPath,
        costPrice: Number.isNaN(parsedCost) ? 0 : parsedCost,
        sellingPrice: Number.isNaN(parsedSelling) ? 0 : parsedSelling,
        quantity:
          parsedQty !== null && Number.isNaN(parsedQty) ? null : parsedQty,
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editingItem ? t.items.editTitle : t.items.createTitle}
          </DialogTitle>
          <DialogDescription>
            {editingItem ? t.items.editDesc : t.items.createDesc}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="item-upc">{t.items.upc}</Label>
              <Input
                id="item-upc"
                placeholder={t.items.upcPlaceholder}
                value={upc}
                onChange={(e) => setUpc(e.target.value)}
                className="font-mono"
              />
            </div>

            <div className="grid gap-2">
              <Label>{t.items.categoryLabel}</Label>
              <Select
                value={categoryFullPath}
                onValueChange={(value) => {
                  if (value) setCategoryFullPath(value)
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ITEM_CATEGORIES.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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

          <div className="grid gap-2">
            <Label htmlFor="item-quantity">{t.items.quantity}</Label>
            <Input
              id="item-quantity"
              type="number"
              placeholder={t.items.quantityPlaceholder}
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="tabular-nums"
            />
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
