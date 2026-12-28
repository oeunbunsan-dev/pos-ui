"use client"

import * as React from "react"
import { formatDistanceToNow } from "date-fns"
import {
  Clock,
  PauseCircle,
  Play,
  ShoppingBag,
  StickyNote,
  Trash2,
  User,
} from "lucide-react"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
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
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import type { HeldSaleApiRecord } from "@/src/shared/apis/services/sale.service"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

interface PauseSaleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  customerName: string
  itemCount: number
  formattedTotal: string
  initialNote?: string
  isSubmitting: boolean
  onConfirm: (note: string) => void | Promise<void>
}

export function PauseSaleDialog({
  open,
  onOpenChange,
  customerName,
  itemCount,
  formattedTotal,
  initialNote = "",
  isSubmitting,
  onConfirm,
}: PauseSaleDialogProps) {
  const { t } = useAppSettings()
  const [note, setNote] = React.useState(initialNote)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    void onConfirm(note.trim())
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isSubmitting) onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PauseCircle className="size-4 text-amber-600" />
            <span>{t.sales.pauseSaleTitle}</span>
          </DialogTitle>
          <DialogDescription>{t.sales.pauseSaleDesc}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5 rounded-lg border bg-muted/30 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {t.sales.customerLabel}
              </span>
              <span className="font-medium text-foreground">{customerName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">{t.sales.cartTitle}</span>
              <span className="font-medium text-foreground tabular-nums">
                {itemCount} {t.sales.itemsCount}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 border-t pt-1.5">
              <span className="font-semibold text-foreground">
                {t.sales.total}
              </span>
              <span className="font-bold text-blue-600 tabular-nums">
                {formattedTotal}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pause-sale-note" className="text-xs font-medium">
              {t.sales.pauseNoteLabel}
            </Label>
            <Input
              id="pause-sale-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.sales.pauseNotePlaceholder}
              maxLength={255}
              autoFocus
              disabled={isSubmitting}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              {t.sales.confirmSaleCancel}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="gap-1.5 bg-amber-600 text-white hover:bg-amber-700"
            >
              <PauseCircle className="size-4" />
              <span>{t.sales.pauseSaleConfirm}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

interface PausedSalesSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  heldSales: HeldSaleApiRecord[]
  activeHeldSaleId: string | null
  formatPrice: (usdAmount: number) => string
  resumingId: string | null
  discardingId: string | null
  onResume: (held: HeldSaleApiRecord) => void
  onDiscard: (id: string) => void
}

export function PausedSalesSheet({
  open,
  onOpenChange,
  heldSales,
  activeHeldSaleId,
  formatPrice,
  resumingId,
  discardingId,
  onResume,
  onDiscard,
}: PausedSalesSheetProps) {
  const { t } = useAppSettings()

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
      >
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle className="flex items-center gap-2">
            <PauseCircle className="size-4 text-amber-600" />
            <span>{t.sales.pausedSalesTitle}</span>
            <Badge variant="secondary" className="rounded-full tabular-nums">
              {heldSales.length}
            </Badge>
          </SheetTitle>
          <SheetDescription>{t.sales.pausedSalesDesc}</SheetDescription>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          {heldSales.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <ShoppingBag className="size-5" />
              </div>
              <p className="text-sm font-medium text-foreground">
                {t.sales.noPausedSalesTitle}
              </p>
              <p className="text-xs text-muted-foreground">
                {t.sales.noPausedSalesDesc}
              </p>
            </div>
          ) : (
            <div className="space-y-3 p-4">
              {heldSales.map((held) => {
                const isActive = activeHeldSaleId === held.id
                const isBusy =
                  resumingId === held.id || discardingId === held.id
                const createdDate = held.createdAt
                  ? new Date(held.createdAt)
                  : null
                const timeAgo =
                  createdDate && !Number.isNaN(createdDate.getTime())
                    ? formatDistanceToNow(createdDate, { addSuffix: true })
                    : ""
                const previewLines = held.lines.slice(0, 3)
                const extraCount = Math.max(0, held.lines.length - 3)

                return (
                  <div
                    key={held.id}
                    className={`rounded-xl border bg-card p-3.5 shadow-2xs transition-colors ${
                      isActive
                        ? "border-amber-500/60 bg-amber-500/5 ring-1 ring-amber-500/20"
                        : "hover:border-foreground/20"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className="font-mono text-[11px] font-semibold"
                          >
                            {held.holdCode}
                          </Badge>
                          {isActive && (
                            <Badge className="bg-amber-600 text-[10px] text-white">
                              {t.sales.resumedBadge}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                          <User className="size-3.5 shrink-0 text-muted-foreground" />
                          <span className="truncate">{held.customerName}</span>
                        </div>
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        <p className="text-sm font-bold text-blue-600">
                          {formatPrice(held.estimatedTotal)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {held.itemCount} {t.sales.itemsCount}
                        </p>
                      </div>
                    </div>

                    {held.note && (
                      <div className="mt-2 flex items-start gap-1.5 rounded-md bg-muted/50 px-2.5 py-1.5 text-xs text-muted-foreground">
                        <StickyNote className="mt-0.5 size-3 shrink-0 text-amber-600" />
                        <span className="break-words text-foreground/90">
                          {held.note}
                        </span>
                      </div>
                    )}

                    {previewLines.length > 0 && (
                      <div className="mt-2.5 space-y-1 border-t pt-2 text-[11px] text-muted-foreground">
                        {previewLines.map((line, idx) => (
                          <div
                            key={`${line.itemId}-${line.itemUnitId ?? "base"}-${idx}`}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate">
                              {line.quantity}× {line.itemName} ({line.unitName})
                            </span>
                            <span className="shrink-0 tabular-nums">
                              {formatPrice(line.unitPrice * line.quantity)}
                            </span>
                          </div>
                        ))}
                        {extraCount > 0 && (
                          <p className="text-[10px] italic">
                            +{extraCount} more…
                          </p>
                        )}
                      </div>
                    )}

                    <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5">
                      <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                        <Clock className="size-3 shrink-0" />
                        <span className="truncate">
                          {timeAgo}
                          {held.employeeName ? ` · ${held.employeeName}` : ""}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => onDiscard(held.id)}
                          className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="mr-1 size-3.5" />
                          {t.sales.discardPausedSale}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={isBusy || isActive}
                          onClick={() => onResume(held)}
                          className="h-7 gap-1 bg-blue-600 px-2.5 text-xs text-white hover:bg-blue-700"
                        >
                          <Play className="size-3" />
                          {t.sales.resumeSale}
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}

interface ResumeConflictDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  targetHoldCode: string
  isBusy: boolean
  onSwap: () => void | Promise<void>
  onReplace: () => void | Promise<void>
}

export function ResumeConflictDialog({
  open,
  onOpenChange,
  targetHoldCode,
  isBusy,
  onSwap,
  onReplace,
}: ResumeConflictDialogProps) {
  const { t } = useAppSettings()

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isBusy) onOpenChange(nextOpen)
      }}
    >
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle>{t.sales.resumeConflictTitle}</AlertDialogTitle>
          <AlertDialogDescription>
            {t.sales.resumeConflictDesc}{" "}
            <span className="font-mono font-semibold text-foreground">
              ({targetHoldCode})
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex-col gap-2 sm:flex-col">
          <AlertDialogAction
            disabled={isBusy}
            onClick={() => void onSwap()}
            className="w-full bg-blue-600 text-white hover:bg-blue-700"
          >
            {t.sales.resumeSwapAction}
          </AlertDialogAction>
          <Button
            type="button"
            variant="outline"
            disabled={isBusy}
            onClick={() => void onReplace()}
            className="w-full text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            {t.sales.resumeReplaceAction}
          </Button>
          <AlertDialogCancel disabled={isBusy} className="w-full">
            {t.sales.confirmSaleCancel}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
