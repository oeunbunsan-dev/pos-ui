"use client"

import * as React from "react"
import {
  Check,
  Eye,
  FileText,
  Loader2,
  Palette,
  QrCode,
  RotateCcw,
  Save,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import {
  DEFAULT_INVOICE_CONFIG,
  type InvoiceConfig,
} from "@/src/shared/apis/services/settings.service"
import { ImageUploadField } from "@/src/shared/components/customs/form/image-upload-field"
import {
  InvoicePageSheet,
  paginateInvoiceLines,
} from "@/src/shared/features/sales/components/invoice-document"
import type { CompletedSale } from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { formatApiError } from "@/src/shared/utils/api-error"

const INVOICE_COLOR_PRESETS = [
  "#111111",
  "#1d4ed8",
  "#15803d",
  "#b91c1c",
  "#dc2626",
  "#d97706",
] as const

type InvoiceColorFieldKey =
  | "headerTextColor"
  | "tableHeaderBgColor"
  | "tableHeaderTextColor"
  | "borderColor"
  | "priceTextColor"
  | "discountTextColor"
  | "totalTextColor"
  | "paidTextColor"
  | "debtTextColor"

const SAMPLE_PREVIEW_SALE: CompletedSale = {
  invoiceNo: "INV-2026-0001",
  date: "28/12/2026",
  createdAt: "2026-12-28T07:30:00.000Z",
  customerName: "ជាង ចេង",
  customerAddress: "ភ្នំពេញ",
  customerPhone: "012 345 678",
  sellerName: "SYSTEM ADMIN",
  paymentMethod: "cash",
  subtotal: 10.38,
  discountPercent: 0,
  discountAmount: 0,
  total: 10.38,
  previousDebt: 0,
  totalDebt: 10.38,
  remainingDebt: 0.38,
  khrRate: 4100,
  paid: 10.0,
  change: 0,
  lines: [
    {
      lineKey: "sample-1",
      item: {
        id: "sample-1",
        name: "សំបកកង់មុខស្កុបពី",
        upc: "",
        category: "",
        baseUnit: "pcs",
        price: 10.38,
        stock: null,
        accent: "blue",
      },
      unitId: null,
      unitName: "pcs",
      conversionFactor: 1,
      unitPrice: 10.38,
      quantity: 1,
    },
  ],
}

export function InvoiceSettingsCard() {
  const { locale, khrRate, invoiceConfig, saveInvoiceConfig } = useAppSettings()
  const isKm = locale === "km"

  const [draft, setDraft] = React.useState<InvoiceConfig>(invoiceConfig)
  const [isDirty, setIsDirty] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)
  const [previewOpen, setPreviewOpen] = React.useState(false)

  // Keep draft synced with remote settings when user hasn't edited locally
  const activeConfig = isDirty ? draft : invoiceConfig

  const updateField = <K extends keyof InvoiceConfig>(
    key: K,
    value: InvoiceConfig[K]
  ) => {
    setDraft((prev) => ({ ...(isDirty ? prev : invoiceConfig), [key]: value }))
    setIsDirty(true)
  }

  const handleSave = async () => {
    if (isSaving) return
    setIsSaving(true)
    try {
      const saved = await saveInvoiceConfig(activeConfig)
      setDraft(saved)
      setIsDirty(false)
      toast.add({
        type: "success",
        title: isKm
          ? "បានរក្សាទុកការកំណត់វិក្កយបត្រ"
          : "Invoice settings saved",
        description: isKm
          ? "ក្បាល និងបាតវិក្កយបត្រថ្មីត្រូវបានអនុវត្ត។"
          : "Your updated invoice header and footer are now active.",
      })
    } catch (error) {
      toast.add({
        type: "error",
        title: isKm
          ? "មិនអាចរក្សាទុកការកំណត់វិក្កយបត្របានទេ"
          : "Unable to save invoice settings",
        description: formatApiError(
          error,
          isKm
            ? "សូមព្យាយាមម្តងទៀត។"
            : "Please try again."
        ),
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleResetDefaults = () => {
    setDraft(DEFAULT_INVOICE_CONFIG)
    setIsDirty(true)
  }

  const previewPages = React.useMemo(
    () =>
      paginateInvoiceLines(
        SAMPLE_PREVIEW_SALE.lines,
        activeConfig.rowsPerPage
      ),
    [activeConfig.rowsPerPage]
  )

  return (
    <>
      <Card className="shadow-xs">
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20">
                <FileText className="size-5" />
              </div>
              <div className="space-y-0.5">
                <CardTitle className="text-base">
                  {isKm
                    ? "ការកំណត់ក្បាល និងបាតវិក្កយបត្រ"
                    : "Invoice Header & Footer"}
                </CardTitle>
                <CardDescription className="text-xs">
                  {isKm
                    ? "កែសម្រួលឈ្មោះហាង អាសយដ្ឋាន លេខទូរសព្ទ ព័ត៌មានធនាគារ/QR និងហត្ថលេខាលើវិក្កយបត្រ"
                    : "Customize shop title, address, phone numbers, bank/QR payment details, footer note, and signature labels on printed invoices."}
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewOpen(true)}
                className="gap-1.5"
              >
                <Eye className="size-3.5" />
                <span>{isKm ? "មើលវិក្កយបត្រ" : "Preview"}</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isSaving}
                onClick={handleResetDefaults}
                className="gap-1.5"
              >
                <RotateCcw className="size-3.5" />
                <span>{isKm ? "លំនាំដើម" : "Defaults"}</span>
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSaving || !isDirty}
                onClick={() => void handleSave()}
                className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
              >
                {isSaving ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : isDirty ? (
                  <Save className="size-3.5" />
                ) : (
                  <Check className="size-3.5" />
                )}
                <span>
                  {isKm
                    ? isDirty
                      ? "រក្សាទុក"
                      : "បានរក្សាទុក"
                    : isDirty
                      ? "Save Invoice"
                      : "Saved"}
                </span>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Section 1: Header */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {isKm ? "១. ក្បាលវិក្កយបត្រ (Header)" : "1. Invoice Header"}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5 sm:col-span-2">
                <Label htmlFor="inv-shop-title" className="text-xs">
                  {isKm ? "ឈ្មោះហាង / ចំណងជើងធំ" : "Shop Title / Banner"}
                </Label>
                <Input
                  id="inv-shop-title"
                  value={activeConfig.shopTitle}
                  onChange={(e) => updateField("shopTitle", e.target.value)}
                  placeholder={DEFAULT_INVOICE_CONFIG.shopTitle}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="inv-title-kh" className="text-xs">
                  {isKm ? "ចំណងជើងវិក្កយបត្រ (ខ្មែរ)" : "Invoice Title (Khmer)"}
                </Label>
                <Input
                  id="inv-title-kh"
                  value={activeConfig.invoiceTitleKh}
                  onChange={(e) =>
                    updateField("invoiceTitleKh", e.target.value)
                  }
                  placeholder="វិក្កយបត្រ"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="inv-title-en" className="text-xs">
                  {isKm
                    ? "ចំណងជើងវិក្កយបត្រ (អង់គ្លេស)"
                    : "Invoice Title (English)"}
                </Label>
                <Input
                  id="inv-title-en"
                  value={activeConfig.invoiceTitleEn}
                  onChange={(e) =>
                    updateField("invoiceTitleEn", e.target.value)
                  }
                  placeholder="INVOICE"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="inv-address" className="text-xs">
                  {isKm ? "អាសយដ្ឋានហាង" : "Shop Address"}
                </Label>
                <Input
                  id="inv-address"
                  value={activeConfig.shopAddress}
                  onChange={(e) => updateField("shopAddress", e.target.value)}
                  placeholder={DEFAULT_INVOICE_CONFIG.shopAddress}
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="inv-default-seller" className="text-xs">
                  {isKm ? "ឈ្មោះអ្នកលក់លំនាំដើម" : "Default Seller Name"}
                </Label>
                <Input
                  id="inv-default-seller"
                  value={activeConfig.defaultSellerName}
                  onChange={(e) =>
                    updateField("defaultSellerName", e.target.value)
                  }
                  placeholder="NAICHY"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="inv-phone-1" className="text-xs">
                  {isKm ? "លេខទូរសព្ទ ជួរទី១" : "Phone Line 1"}
                </Label>
                <Input
                  id="inv-phone-1"
                  value={activeConfig.phoneLine1}
                  onChange={(e) => updateField("phoneLine1", e.target.value)}
                  placeholder="095 28 13 28 / 093 28 13 28"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="inv-phone-2" className="text-xs">
                  {isKm ? "លេខទូរសព្ទ ជួរទី២" : "Phone Line 2"}
                </Label>
                <Input
                  id="inv-phone-2"
                  value={activeConfig.phoneLine2}
                  onChange={(e) => updateField("phoneLine2", e.target.value)}
                  placeholder="015 28 13 28"
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Section 2: Bank / QR Payment Footer */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <QrCode className="size-4 text-blue-600" />
                <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                  {isKm
                    ? "២. ព័ត៌មានធនាគារ និង QR ទូទាត់"
                    : "2. Payment Bank & QR Code"}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <Label
                  htmlFor="inv-show-bank"
                  className="cursor-pointer text-xs text-muted-foreground"
                >
                  {isKm ? "បង្ហាញលើវិក្កយបត្រ" : "Show on invoice"}
                </Label>
                <Switch
                  id="inv-show-bank"
                  checked={activeConfig.showBankInfo}
                  onCheckedChange={(checked) =>
                    updateField("showBankInfo", checked)
                  }
                />
              </div>
            </div>

            {activeConfig.showBankInfo && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="inv-bank-label" className="text-xs">
                    {isKm ? "ឈ្មោះធនាគារ" : "Bank Label"}
                  </Label>
                  <Input
                    id="inv-bank-label"
                    value={activeConfig.bankLabel}
                    onChange={(e) => updateField("bankLabel", e.target.value)}
                    placeholder="ABA ($)"
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="inv-bank-account" className="text-xs">
                    {isKm ? "លេខគណនី" : "Account Number"}
                  </Label>
                  <Input
                    id="inv-bank-account"
                    value={activeConfig.bankAccount}
                    onChange={(e) => updateField("bankAccount", e.target.value)}
                    placeholder="002 020 691"
                  />
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="inv-bank-name" className="text-xs">
                    {isKm ? "ឈ្មោះម្ចាស់គណនី" : "Account Holder Name"}
                  </Label>
                  <Input
                    id="inv-bank-name"
                    value={activeConfig.bankAccountName}
                    onChange={(e) =>
                      updateField("bankAccountName", e.target.value)
                    }
                    placeholder="Naychi NY"
                  />
                </div>

                <div className="sm:col-span-3">
                  <ImageUploadField
                    value={activeConfig.qrImageUrl || null}
                    onChange={(url) => updateField("qrImageUrl", url ?? "")}
                    folder="general"
                    variant="square"
                    label={
                      isKm
                        ? "រូបភាព QR Code ធនាគារ (ស្រេចចិត្ត — បើទទេនឹងប្រើ QR ស្វ័យប្រវត្តិ)"
                        : "Payment QR Image (Optional — falls back to auto QR if empty)"
                    }
                    disabled={isSaving}
                  />
                </div>
              </div>
            )}
          </div>

          <Separator />

          {/* Section 3: Footer, Signatures & Layout */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
              {isKm
                ? "៣. បាតវិក្កយបត្រ ហត្ថលេខា និងទម្រង់"
                : "3. Footer, Signatures & Layout"}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="grid gap-1.5">
                <Label htmlFor="inv-sig-seller" className="text-xs">
                  {isKm ? "ហត្ថលេខាខាងឆ្វេង" : "Left Signature Label"}
                </Label>
                <Input
                  id="inv-sig-seller"
                  value={activeConfig.sellerSignatureLabel}
                  onChange={(e) =>
                    updateField("sellerSignatureLabel", e.target.value)
                  }
                  placeholder="អ្នកលក់"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="inv-sig-receiver" className="text-xs">
                  {isKm ? "ហត្ថលេខាខាងស្តាំ" : "Right Signature Label"}
                </Label>
                <Input
                  id="inv-sig-receiver"
                  value={activeConfig.receiverSignatureLabel}
                  onChange={(e) =>
                    updateField("receiverSignatureLabel", e.target.value)
                  }
                  placeholder="អ្នកទទួល"
                />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="inv-rows-per-page" className="text-xs">
                  {isKm ? "ចំនួនជួរក្នុង ១ ទំព័រ (6–25)" : "Rows Per Page (6–25)"}
                </Label>
                <Input
                  id="inv-rows-per-page"
                  type="number"
                  min={6}
                  max={25}
                  value={activeConfig.rowsPerPage}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10)
                    if (!Number.isNaN(parsed)) {
                      updateField("rowsPerPage", Math.min(25, Math.max(6, parsed)))
                    }
                  }}
                  className="tabular-nums"
                />
              </div>

              <div className="grid gap-1.5 sm:col-span-3">
                <Label htmlFor="inv-footer-note" className="text-xs">
                  {isKm
                    ? "កំណត់ចំណាំបាតវិក្កយបត្រ (ស្រេចចិត្ត)"
                    : "Footer Note / Policy (Optional)"}
                </Label>
                <Textarea
                  id="inv-footer-note"
                  rows={2}
                  value={activeConfig.footerNote}
                  onChange={(e) => updateField("footerNote", e.target.value)}
                  placeholder={
                    isKm
                      ? "ឧ. ទំនិញទិញរួចមិនអាចប្តូរជាប្រាក់វិញបានទេ។ សូមអរគុណ!"
                      : "e.g. Goods sold are not refundable. Thank you for shopping with us!"
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2 sm:col-span-3">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="inv-show-rate"
                    className="cursor-pointer text-xs font-medium"
                  >
                    {isKm
                      ? "បង្ហាញអត្រាប្តូរប្រាក់ ($1 = ៛ ...)"
                      : "Show Exchange Rate ($1 = ៛ ...)"}
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    {isKm
                      ? "បង្ហាញអត្រាប្តូរប្រាក់នៅបាតវិក្កយបត្រ"
                      : "Display the USD to KHR exchange rate line in the invoice footer."}
                  </p>
                </div>
                <Switch
                  id="inv-show-rate"
                  checked={activeConfig.showExchangeRate}
                  onCheckedChange={(checked) =>
                    updateField("showExchangeRate", checked)
                  }
                />
              </div>
            </div>
          </div>

          <Separator />

          {/* Section 4: Invoice Colors */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Palette className="size-4 text-blue-600" />
              <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {isKm ? "៤. ពណ៌លើវិក្កយបត្រ (Colors)" : "4. Invoice Colors"}
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    key: "totalTextColor",
                    label: isKm ? "ពណ៌ប្រាក់សរុប" : "Total Amount Color",
                  },
                  {
                    key: "paidTextColor",
                    label: isKm ? "ពណ៌ប្រាក់ទទួលបាន" : "Amount Received Color",
                  },
                  {
                    key: "debtTextColor",
                    label: isKm ? "ពណ៌ប្រាក់ជំពាក់" : "Amount Owed / Debt Color",
                  },
                  {
                    key: "priceTextColor",
                    label: isKm ? "ពណ៌តម្លៃទំនិញ" : "Item Price Color",
                  },
                  {
                    key: "discountTextColor",
                    label: isKm ? "ពណ៌បញ្ចុះតម្លៃ" : "Discount Color",
                  },
                  {
                    key: "headerTextColor",
                    label: isKm ? "ពណ៌ក្បាលវិក្កយបត្រ" : "Header Title Color",
                  },
                  {
                    key: "tableHeaderBgColor",
                    label: isKm ? "ផ្ទៃក្បាលតារាង" : "Table Header Background",
                  },
                  {
                    key: "tableHeaderTextColor",
                    label: isKm ? "អក្សរក្បាលតារាង" : "Table Header Text",
                  },
                  {
                    key: "borderColor",
                    label: isKm ? "ពណ៌បន្ទាត់តារាង" : "Table Border Color",
                  },
                ] as Array<{ key: InvoiceColorFieldKey; label: string }>
              ).map(({ key, label }) => {
                const value = activeConfig[key] || DEFAULT_INVOICE_CONFIG[key]
                return (
                  <div
                    key={key}
                    className="space-y-2 rounded-lg border bg-muted/20 p-2.5"
                  >
                    <Label htmlFor={`inv-color-${key}`} className="text-xs font-medium">
                      {label}
                    </Label>
                    <div className="flex items-center gap-2">
                      <input
                        id={`inv-color-${key}`}
                        type="color"
                        value={value}
                        disabled={isSaving}
                        onChange={(e) => updateField(key, e.target.value)}
                        className="h-8 w-10 shrink-0 cursor-pointer rounded-md border bg-background p-0.5"
                      />
                      <Input
                        value={value}
                        disabled={isSaving}
                        onChange={(e) => {
                          const raw = e.target.value
                          if (/^#[0-9a-fA-F]{0,6}$/.test(raw)) {
                            updateField(key, raw)
                          }
                        }}
                        onBlur={(e) => {
                          if (!/^#[0-9a-fA-F]{6}$/.test(e.target.value)) {
                            updateField(key, DEFAULT_INVOICE_CONFIG[key])
                          }
                        }}
                        maxLength={7}
                        className="h-8 font-mono text-xs uppercase"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      {(key === "tableHeaderBgColor"
                        ? ["#ffffff", "#f1f5f9", "#eff6ff", "#ecfdf5", "#1e293b", "#1d4ed8"]
                        : INVOICE_COLOR_PRESETS
                      ).map((swatch) => (
                        <button
                          key={swatch}
                          type="button"
                          disabled={isSaving}
                          onClick={() => updateField(key, swatch)}
                          title={swatch}
                          aria-label={`Set ${label} to ${swatch}`}
                          style={{ backgroundColor: swatch }}
                          className={`size-4 rounded-full border transition-transform hover:scale-110 ${
                            value.toLowerCase() === swatch.toLowerCase()
                              ? "ring-2 ring-blue-600 ring-offset-1"
                              : "border-black/20"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="flex max-h-[92vh] flex-col overflow-hidden sm:max-w-[700px]">
          <DialogHeader className="shrink-0">
            <DialogTitle>
              {isKm ? "មើលគំរូវិក្កយបត្រ" : "Invoice Preview"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {isKm
                ? "នេះជាទម្រង់វិក្កយបត្រដែលនឹងបង្ហាញពេលបោះពុម្ព"
                : "Live preview of how your invoice will appear when printed."}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-y-auto rounded-lg bg-muted/40 p-3">
            {previewPages[0] && (
              <InvoicePageSheet
                sale={SAMPLE_PREVIEW_SALE}
                page={previewPages[0]}
                khrRate={khrRate}
                currency="khr"
                config={activeConfig}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
