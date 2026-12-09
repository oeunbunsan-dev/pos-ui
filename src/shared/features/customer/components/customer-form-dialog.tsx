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
import { ImageUploadField } from "@/src/shared/components/customs/form/image-upload-field"
import {
  CUSTOMER_LOCATIONS,
  type Customer,
} from "@/src/shared/features/customer/data/customer-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

export interface CustomerFormValues {
  name: string
  phoneNumber: string
  address1: string
  location: string
  avatarUrl: string | null
}

interface CustomerFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingCustomer: Customer | null
  onSubmit: (values: CustomerFormValues) => Promise<void>
}

export function CustomerFormDialog({
  open,
  onOpenChange,
  editingCustomer,
  onSubmit,
}: CustomerFormDialogProps) {
  const { t } = useAppSettings()
  const [name, setName] = React.useState(editingCustomer?.name ?? "")
  const [phoneNumber, setPhoneNumber] = React.useState(
    editingCustomer?.phoneNumber ?? ""
  )
  const [address1, setAddress1] = React.useState(
    editingCustomer?.address1 ?? ""
  )
  const [location, setLocation] = React.useState<string>(
    editingCustomer?.location || CUSTOMER_LOCATIONS[0]
  )
  const [avatarUrl, setAvatarUrl] = React.useState<string | null>(
    editingCustomer?.avatarUrl ?? null
  )
  const [submitError, setSubmitError] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!name.trim() || isSubmitting) return

    setSubmitError("")
    setIsSubmitting(true)
    try {
      await onSubmit({
        name: name.trim(),
        phoneNumber: phoneNumber.trim(),
        address1: address1.trim(),
        location,
        avatarUrl: avatarUrl?.trim() || null,
      })
      onOpenChange(false)
    } catch (error) {
      console.error("Error saving customer:", error)
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : t.customers.saveError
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
            {editingCustomer
              ? t.customers.editTitle
              : t.customers.createTitle}
          </DialogTitle>
          <DialogDescription>
            {editingCustomer
              ? t.customers.editDesc
              : t.customers.createDesc}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <ImageUploadField
            value={avatarUrl}
            onChange={setAvatarUrl}
            folder="avatars"
            variant="avatar"
            label={t.customers.avatar}
            disabled={isSubmitting}
          />

          <div className="grid gap-2">
            <Label htmlFor="customer-name">{t.customers.name}</Label>
            <Input
              id="customer-name"
              placeholder={t.customers.namePlaceholder}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="customer-phone">{t.customers.phoneNumber}</Label>
            <Input
              id="customer-phone"
              type="tel"
              placeholder={t.customers.phonePlaceholder}
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="customer-address">{t.customers.address1}</Label>
            <Input
              id="customer-address"
              placeholder={t.customers.addressPlaceholder}
              value={address1}
              onChange={(e) => setAddress1(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label>{t.customers.locationLabel}</Label>
            <Select
              value={location}
              onValueChange={(value) => {
                if (value) setLocation(value)
              }}
            >
              <SelectTrigger className="w-full">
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
              {t.customers.cancel}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {editingCustomer
                ? t.customers.saveChanges
                : t.customers.createCustomer}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
