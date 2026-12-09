"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"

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
import { toast } from "@/components/ui/toast"
import {
  itemService,
  type ItemCategoryRecord,
} from "@/src/shared/apis/services/item.service"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface CategoryFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: (category: ItemCategoryRecord) => void
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  onCreated,
}: CategoryFormDialogProps) {
  const { t } = useAppSettings()

  const [name, setName] = React.useState("")
  const [submitError, setSubmitError] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName || isSubmitting) return

    setSubmitError("")
    setIsSubmitting(true)
    try {
      const created = await itemService.createItemCategory({
        name: trimmedName,
      })
      toast.add({
        type: "success",
        title: t.items.categoryCreated,
        description: created.fullPath || created.name,
      })
      onCreated?.(created)
      onOpenChange(false)
    } catch (error) {
      console.error("Error creating category:", error)
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : t.items.categoryCreateError
      setSubmitError(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.items.createCategoryTitle}</DialogTitle>
          <DialogDescription>{t.items.createCategoryDesc}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="category-name">{t.items.categoryName}</Label>
            <Input
              id="category-name"
              placeholder={t.items.categoryPlaceholder}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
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
              disabled={isSubmitting || !name.trim()}
              className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
            >
              {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
              <span>{t.items.createCategory}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
