"use client"

import * as React from "react"
import { Barcode, Plus, ShoppingCart } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { resolveImageUrl } from "@/src/shared/apis/services/upload.service"
import {
  formatKhr,
  formatUsd,
  type SaleCatalogItem,
  type SaleCurrency,
} from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface SaleImagePreviewDialogProps {
  item: SaleCatalogItem | null
  open: boolean
  onOpenChange: (open: boolean) => void
  currency?: SaleCurrency
  inCartQty?: number
  isOutOfStock?: boolean
  onAddToCart?: (item: SaleCatalogItem) => void
}

export function SaleImagePreviewDialog({
  item,
  open,
  onOpenChange,
  currency = "usd",
  inCartQty = 0,
  isOutOfStock = false,
  onAddToCart,
}: SaleImagePreviewDialogProps) {
  const { t, khrRate } = useAppSettings()
  const isKhr = currency === "khr"
  const imageUrl = item ? resolveImageUrl(item.imageUrl) : undefined

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {item && (
          <>
            <DialogHeader className="border-b px-5 py-4 pr-11">
              <DialogTitle className="line-clamp-2 text-base font-semibold">
                {item.name}
              </DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-2 text-xs">
                {item.category && <span>{item.category}</span>}
                {item.upc && (
                  <span className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                    <Barcode className="size-3" />
                    {item.upc}
                  </span>
                )}
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-center justify-center bg-muted/35 p-4 sm:p-6">
              {imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt={item.name}
                  className="max-h-[65vh] w-full rounded-lg object-contain"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/20 px-5 py-3.5">
              <div className="tabular-nums">
                <p className="text-base font-bold text-blue-600">
                  {isKhr
                    ? formatKhr(item.price, khrRate)
                    : formatUsd(item.price)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {isKhr
                    ? formatUsd(item.price)
                    : formatKhr(item.price, khrRate)}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <DialogClose render={<Button variant="outline" size="sm" />}>
                  {t.sales.confirmSaleCancel}
                </DialogClose>
                {onAddToCart && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={isOutOfStock}
                    onClick={() => onAddToCart(item)}
                    className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
                  >
                    {inCartQty > 0 ? (
                      <ShoppingCart className="size-3.5" />
                    ) : (
                      <Plus className="size-3.5" />
                    )}
                    <span>{t.sales.cartTitle}</span>
                    {inCartQty > 0 && (
                      <Badge className="ml-0.5 h-4.5 min-w-4.5 justify-center rounded-full bg-white/20 px-1 text-[10px] font-semibold text-white tabular-nums">
                        {inCartQty}
                      </Badge>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
