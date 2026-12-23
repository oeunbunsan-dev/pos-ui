"use client"

import * as React from "react"
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CreditCard,
  History,
  Loader2,
  QrCode,
  RotateCcw,
  Wallet,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { toast } from "@/components/ui/toast"
import {
  customerService,
  type CustomerDebtLedgerEntry,
} from "@/src/shared/apis/services/customer.service"
import type { Customer } from "@/src/shared/features/customer/data/customer-data"
import {
  formatKhr,
  formatUsd,
} from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { formatApiError } from "@/src/shared/utils/api-error"

interface CustomerDebtDialogProps {
  customer: Customer | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDebtUpdated: (customerId: string, nextDebtBalance: number) => void
}

export function CustomerDebtDialog({
  customer,
  open,
  onOpenChange,
  onDebtUpdated,
}: CustomerDebtDialogProps) {
  const { khrRate } = useAppSettings()
  const [balance, setBalance] = React.useState(customer?.debtBalance ?? 0)
  const [entries, setEntries] = React.useState<CustomerDebtLedgerEntry[]>([])
  const [isLoading, setIsLoading] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [amountInput, setAmountInput] = React.useState("")
  const [paymentMethod, setPaymentMethod] = React.useState<
    "cash" | "khqr" | "card"
  >("cash")
  const [note, setNote] = React.useState("")
  const [errorMsg, setErrorMsg] = React.useState("")

  React.useEffect(() => {
    if (!open || !customer) return
    let active = true

    const loadHistory = async () => {
      setIsLoading(true)
      try {
        const res = await customerService.getDebtHistory(customer.id)
        if (!active) return
        const nextBal = Number(res.customer.debtBalance ?? 0)
        setBalance(Number.isNaN(nextBal) ? 0 : nextBal)
        setEntries(res.entries)
        setErrorMsg("")
      } catch (err) {
        if (!active) return
        setErrorMsg(formatApiError(err, "Failed to load debt history"))
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void loadHistory()

    return () => {
      active = false
    }
  }, [open, customer])

  if (!customer) return null

  const parsedAmount = Number.parseFloat(amountInput)
  const validAmount =
    !Number.isNaN(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0
  const nextRemaining = Math.max(0, balance - validAmount)
  const repaymentChange = Math.max(0, validAmount - balance)

  const handleSubmitRepayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (validAmount <= 0 || balance <= 0 || isSubmitting) return

    setErrorMsg("")
    setIsSubmitting(true)
    try {
      const res = await customerService.recordRepayment(customer.id, {
        amount: validAmount,
        paymentMethod,
        note: note.trim() || undefined,
      })
      const nextBal = Number(res.customer.debtBalance ?? 0)
      setBalance(nextBal)
      setEntries((prev) => [res.entry, ...prev])
      setAmountInput("")
      setNote("")
      onDebtUpdated(customer.id, nextBal)
      toast.add({
        type: "success",
        title: "ប្រាក់សងត្រូវបានកត់ត្រា (Repayment Recorded)",
        description: `${customer.name} · ប្រាក់សង ${formatUsd(res.entry.amount)} · ប្រាក់នៅខ្វះ ${formatUsd(nextBal)}`,
      })
    } catch (err) {
      setErrorMsg(formatApiError(err, "Failed to record repayment"))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] flex-col overflow-hidden sm:max-w-lg">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="size-4 text-blue-600" />
            <span>{customer.name} — បំណុល / Debt Ledger</span>
          </DialogTitle>
          <DialogDescription>
            កត់ត្រាប្រាក់សង និងមើលប្រវត្តិជំពាក់ (Record repayments &amp; view
            credit history)
          </DialogDescription>
        </DialogHeader>

        {/* Current Balance Banner */}
        <div
          className={`flex shrink-0 items-center justify-between rounded-xl border px-4 py-3 ${
            balance > 0
              ? "border-rose-500/25 bg-rose-500/10"
              : "border-emerald-500/25 bg-emerald-500/10"
          }`}
        >
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              ជំពាក់សរុបបច្ចុប្បន្ន (Current Balance)
            </p>
            <p className="text-[11px] text-muted-foreground">
              {formatKhr(balance, khrRate)}
            </p>
          </div>
          <p
            className={`text-2xl font-bold tabular-nums ${
              balance > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {formatUsd(balance)}
          </p>
        </div>

        {/* Repayment Form */}
        {balance > 0 && (
          <form
            onSubmit={handleSubmitRepayment}
            className="shrink-0 space-y-3 rounded-xl border bg-muted/25 p-3.5"
          >
            <div className="flex items-center justify-between">
              <Label htmlFor="repayment-amount" className="text-xs font-semibold">
                ប្រាក់សង (Repayment Amount $)
              </Label>
              <button
                type="button"
                onClick={() => setAmountInput(balance.toFixed(2))}
                className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
              >
                សងផ្ដាច់ / Pay Full ({formatUsd(balance)})
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Input
                id="repayment-amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="h-9 bg-background text-sm font-semibold tabular-nums"
              />
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: "cash", label: "Cash", icon: Banknote },
                    { id: "khqr", label: "KHQR", icon: QrCode },
                    { id: "card", label: "Card", icon: CreditCard },
                  ] as const
                ).map((m) => {
                  const Icon = m.icon
                  const active = paymentMethod === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`flex h-9 items-center justify-center gap-1 rounded-md border text-[11px] font-medium transition-colors ${
                        active
                          ? "border-blue-600 bg-blue-600/10 text-blue-700 dark:text-blue-300"
                          : "bg-background text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      <Icon className="size-3" />
                      <span>{m.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <Input
              placeholder="កំណត់ចំណាំ / Note (e.g. ABA transfer, partial cash)..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-8 bg-background text-xs"
            />

            {validAmount > 0 && (
              <div className="flex items-center justify-between rounded-md bg-background px-2.5 py-1.5 text-xs">
                <span className="text-muted-foreground">
                  ប្រាក់នៅខ្វះថ្មី (New Remaining)
                </span>
                <span className="font-bold tabular-nums text-foreground">
                  {formatUsd(nextRemaining)}
                  {repaymentChange > 0 && (
                    <span className="ml-2 text-emerald-600">
                      (Change: {formatUsd(repaymentChange)})
                    </span>
                  )}
                </span>
              </div>
            )}

            {errorMsg && (
              <p role="alert" className="text-xs text-destructive">
                {errorMsg}
              </p>
            )}

            <Button
              type="submit"
              disabled={validAmount <= 0 || isSubmitting}
              className="h-9 w-full bg-blue-600 text-white hover:bg-blue-700"
            >
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              <span>កត់ត្រាប្រាក់សង (Record Repayment)</span>
            </Button>
          </form>
        )}

        <Separator className="shrink-0" />

        {/* Ledger History */}
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
          <div className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <History className="size-3.5" />
            <span>ប្រវត្តិជំពាក់ និងសងប្រាក់ (Ledger History)</span>
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
            {isLoading ? (
              <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
                <Loader2 className="mr-2 size-4 animate-spin" />
                Loading...
              </div>
            ) : entries.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted-foreground">
                មិនទាន់មានប្រវត្តិជំពាក់ទេ (No debt history yet)
              </p>
            ) : (
              entries.map((entry) => {
                const isIncrease = entry.type === "sale_credit"
                const isRefund = entry.type === "refund"
                return (
                  <div
                    key={entry.id}
                    className="flex items-start justify-between gap-3 rounded-lg border bg-card px-3 py-2 text-xs"
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full ${
                          isIncrease
                            ? "bg-rose-500/15 text-rose-600"
                            : isRefund
                              ? "bg-amber-500/15 text-amber-600"
                              : "bg-emerald-500/15 text-emerald-600"
                        }`}
                      >
                        {isIncrease ? (
                          <ArrowUpRight className="size-3.5" />
                        ) : isRefund ? (
                          <RotateCcw className="size-3.5" />
                        ) : (
                          <ArrowDownLeft className="size-3.5" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-foreground">
                            {isIncrease
                              ? "ជំពាក់ថ្មី (Credit Sale)"
                              : isRefund
                                ? "សងវិញ (Refund)"
                                : "ប្រាក់សង (Repayment)"}
                          </span>
                          {entry.invoiceNo && (
                            <Badge
                              variant="outline"
                              className="h-4 px-1.5 font-mono text-[10px]"
                            >
                              {entry.invoiceNo}
                            </Badge>
                          )}
                        </div>
                        {entry.note && (
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {entry.note}
                          </p>
                        )}
                        <p className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
                          {new Date(entry.createdAt).toLocaleString("en-US", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {entry.employeeName ? ` · ${entry.employeeName}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <p
                        className={`font-bold ${
                          isIncrease
                            ? "text-rose-600"
                            : "text-emerald-600"
                        }`}
                      >
                        {isIncrease ? "+" : "-"}
                        {formatUsd(entry.amount)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        Bal: {formatUsd(entry.balanceAfter)}
                      </p>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
