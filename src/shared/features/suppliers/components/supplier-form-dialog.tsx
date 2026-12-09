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
  SUPPLIER_LOCATIONS,
  type Supplier,
} from "@/src/shared/features/suppliers/data/supplier-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

export interface SupplierFormValues {
  companyName: string
  contactName: string
  email: string
  phoneNumber: string
  accountNumber: string
  location: string
  address: string
  balance: number
}

interface SupplierFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingSupplier: Supplier | null
  onSubmit: (values: SupplierFormValues) => Promise<void>
}

export function SupplierFormDialog({
  open,
  onOpenChange,
  editingSupplier,
  onSubmit,
}: SupplierFormDialogProps) {
  const { t } = useAppSettings()

  const [companyName, setCompanyName] = React.useState(
    editingSupplier?.companyName ?? ""
  )
  const [contactName, setContactName] = React.useState(
    editingSupplier?.contactName ?? ""
  )
  const [email, setEmail] = React.useState(editingSupplier?.email ?? "")
  const [phoneNumber, setPhoneNumber] = React.useState(
    editingSupplier?.phoneNumber ?? ""
  )
  const [accountNumber, setAccountNumber] = React.useState(
    editingSupplier?.accountNumber ?? ""
  )
  const [location, setLocation] = React.useState<string>(
    editingSupplier?.location || SUPPLIER_LOCATIONS[0]
  )
  const [address, setAddress] = React.useState(editingSupplier?.address ?? "")
  const [balance, setBalance] = React.useState(
    editingSupplier ? String(editingSupplier.balance) : "0"
  )
  const [submitError, setSubmitError] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!companyName.trim() || isSubmitting) return

    const parsedBalance = Number.parseFloat(balance)
    setSubmitError("")
    setIsSubmitting(true)
    try {
      await onSubmit({
        companyName: companyName.trim(),
        contactName: contactName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim(),
        accountNumber: accountNumber.trim(),
        location,
        address: address.trim(),
        balance: Number.isNaN(parsedBalance) ? 0 : parsedBalance,
      })
      onOpenChange(false)
    } catch (error) {
      console.error("Error saving supplier:", error)
      const message =
        typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof error.message === "string"
          ? error.message
          : t.suppliers.saveError
      setSubmitError(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editingSupplier
              ? t.suppliers.editTitle
              : t.suppliers.createTitle}
          </DialogTitle>
          <DialogDescription>
            {editingSupplier ? t.suppliers.editDesc : t.suppliers.createDesc}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="supplier-company">
                {t.suppliers.companyName}
              </Label>
              <Input
                id="supplier-company"
                placeholder={t.suppliers.companyPlaceholder}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="supplier-contact">
                {t.suppliers.contactName}
              </Label>
              <Input
                id="supplier-contact"
                placeholder={t.suppliers.contactPlaceholder}
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="supplier-email">{t.suppliers.email}</Label>
              <Input
                id="supplier-email"
                type="email"
                placeholder={t.suppliers.emailPlaceholder}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="supplier-phone">{t.suppliers.phoneNumber}</Label>
              <Input
                id="supplier-phone"
                type="tel"
                placeholder={t.suppliers.phonePlaceholder}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label htmlFor="supplier-account">
                {t.suppliers.accountNumber}
              </Label>
              <Input
                id="supplier-account"
                placeholder={t.suppliers.accountPlaceholder}
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="font-mono"
              />
            </div>

            <div className="grid gap-2">
              <Label>{t.suppliers.locationLabel}</Label>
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
                  {SUPPLIER_LOCATIONS.map((loc) => (
                    <SelectItem key={loc} value={loc}>
                      {loc}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="supplier-balance">
                {t.suppliers.balance} ($)
              </Label>
              <Input
                id="supplier-balance"
                type="number"
                step="0.01"
                value={balance}
                onChange={(e) => setBalance(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="supplier-address">{t.suppliers.address}</Label>
            <Input
              id="supplier-address"
              placeholder={t.suppliers.addressPlaceholder}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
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
              {t.suppliers.cancel}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {editingSupplier
                ? t.suppliers.saveChanges
                : t.suppliers.createSupplier}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
