"use client"

import * as React from "react"
import {
  Banknote,
  Barcode,
  CreditCard,
  Minus,
  Package,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShoppingCart,
  Trash2,
  User,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { INITIAL_CUSTOMERS } from "@/src/shared/features/customer/data/customer-data"
import { SaleReceiptDialog } from "@/src/shared/features/sales/components/sale-receipt-dialog"
import {
  formatKhr,
  formatUsd,
  SALE_CATALOG,
  SALE_CATEGORIES,
  type CartLine,
  type CompletedSale,
  type PaymentMethod,
  type SaleCatalogItem,
} from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"

const ACCENT_BOX: Record<SaleCatalogItem["accent"], string> = {
  blue: "bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20",
  emerald: "bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/20",
  amber: "bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20",
  rose: "bg-rose-500/10 text-rose-600 ring-1 ring-rose-500/20",
  violet: "bg-violet-500/10 text-violet-600 ring-1 ring-violet-500/20",
}

const DISCOUNT_PRESETS = [0, 5, 10, 15] as const
const QUICK_CASH_AMOUNTS = [10, 20, 50, 100] as const

export function SaleView() {
  const { t } = useAppSettings()

  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedCategory, setSelectedCategory] = React.useState<string>("all")
  const [cart, setCart] = React.useState<CartLine[]>([])
  const [customerId, setCustomerId] = React.useState<string>("walk-in")
  const [discountPercent, setDiscountPercent] = React.useState<number>(0)
  const [paymentMethod, setPaymentMethod] =
    React.useState<PaymentMethod>("cash")
  const [amountReceived, setAmountReceived] = React.useState<string>("")
  const [completedSale, setCompletedSale] =
    React.useState<CompletedSale | null>(null)
  const [receiptOpen, setReceiptOpen] = React.useState(false)

  const filteredProducts = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return SALE_CATALOG.filter((item) => {
      const matchesCategory =
        selectedCategory === "all" || item.category === selectedCategory
      if (!matchesCategory) return false
      if (!query) return true
      return (
        item.name.toLowerCase().includes(query) ||
        item.upc.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query)
      )
    })
  }, [searchQuery, selectedCategory])

  const cartQtyMap = React.useMemo(() => {
    const map = new Map<string, number>()
    for (const line of cart) {
      map.set(line.item.id, line.quantity)
    }
    return map
  }, [cart])

  const totalItemsCount = React.useMemo(
    () => cart.reduce((sum, line) => sum + line.quantity, 0),
    [cart]
  )

  const subtotal = React.useMemo(
    () => cart.reduce((sum, line) => sum + line.item.price * line.quantity, 0),
    [cart]
  )

  const discountAmount = (subtotal * discountPercent) / 100
  const grandTotal = Math.max(0, subtotal - discountAmount)

  const parsedReceived = Number.parseFloat(amountReceived)
  const effectivePaid =
    paymentMethod === "cash"
      ? Number.isNaN(parsedReceived)
        ? 0
        : parsedReceived
      : grandTotal

  const changeDue =
    paymentMethod === "cash" ? Math.max(0, effectivePaid - grandTotal) : 0

  const canCheckout =
    cart.length > 0 &&
    (paymentMethod !== "cash" ||
      amountReceived.trim() === "" ||
      effectivePaid >= grandTotal)

  const handleAddToCart = (item: SaleCatalogItem) => {
    if (item.stock === 0) return
    setCart((prev) => {
      const existing = prev.find((line) => line.item.id === item.id)
      if (existing) {
        return prev.map((line) =>
          line.item.id === item.id
            ? { ...line, quantity: line.quantity + 1 }
            : line
        )
      }
      return [...prev, { item, quantity: 1 }]
    })
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return
    const query = searchQuery.trim().toLowerCase()
    if (!query) return
    const exactBarcode = SALE_CATALOG.find(
      (item) => item.upc.toLowerCase() === query && item.stock !== 0
    )
    if (exactBarcode) {
      e.preventDefault()
      handleAddToCart(exactBarcode)
      setSearchQuery("")
    }
  }

  const handleUpdateQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((line) =>
          line.item.id === itemId
            ? { ...line, quantity: line.quantity + delta }
            : line
        )
        .filter((line) => line.quantity > 0)
    )
  }

  const handleRemoveLine = (itemId: string) => {
    setCart((prev) => prev.filter((line) => line.item.id !== itemId))
  }

  const handleClearCart = () => {
    setCart([])
    setDiscountPercent(0)
    setAmountReceived("")
    setCustomerId("walk-in")
  }

  const selectedCustomerName = React.useMemo(() => {
    if (customerId === "walk-in") return t.sales.walkInCustomer
    const found = INITIAL_CUSTOMERS.find((c) => c.id === customerId)
    return found?.name ?? t.sales.walkInCustomer
  }, [customerId, t.sales.walkInCustomer])

  const handleCompleteSale = () => {
    if (!canCheckout) return
    const paidAmount =
      paymentMethod === "cash"
        ? amountReceived.trim() === ""
          ? grandTotal
          : effectivePaid
        : grandTotal

    const now = new Date()
    const invoiceNo = `#INV-${now.getFullYear()}-${String(
      Math.floor(1000 + Math.random() * 9000)
    )}`

    const sale: CompletedSale = {
      invoiceNo,
      date: now.toLocaleString("en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      customerName: selectedCustomerName,
      paymentMethod,
      lines: cart,
      subtotal,
      discountPercent,
      discountAmount,
      total: grandTotal,
      paid: paidAmount,
      change: Math.max(0, paidAmount - grandTotal),
    }

    setCompletedSale(sale)
    setReceiptOpen(true)
  }

  const handleNewSale = () => {
    setReceiptOpen(false)
    handleClearCart()
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1fr_400px]">
      {/* Left: Product Catalog */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3.5 shadow-2xs">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={t.sales.searchPlaceholder}
              className="h-10 bg-muted/40 pr-10 pl-9 focus-visible:bg-background"
            />
            <Barcode className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground/60" />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`h-7 rounded-full px-3 text-xs font-medium transition-colors ${
                selectedCategory === "all"
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {t.sales.allCategories}
            </button>
            {SALE_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`h-7 rounded-full px-3 text-xs font-medium transition-colors ${
                  selectedCategory === category
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <Card className="py-14 text-center shadow-2xs">
            <CardContent className="flex flex-col items-center gap-2">
              <div className="flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <Package className="size-5" />
              </div>
              <p className="text-sm font-medium text-muted-foreground">
                {t.sales.noProductsFound}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filteredProducts.map((item) => {
              const inCartQty = cartQtyMap.get(item.id) ?? 0
              const isOutOfStock = item.stock === 0

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => handleAddToCart(item)}
                  className={`group relative flex flex-col justify-between rounded-xl border bg-card p-3.5 text-left shadow-2xs transition-all duration-150 ${
                    isOutOfStock
                      ? "cursor-not-allowed opacity-55"
                      : inCartQty > 0
                        ? "border-blue-600 ring-2 ring-blue-600/20 hover:shadow-sm"
                        : "hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-sm"
                  }`}
                >
                  {inCartQty > 0 && (
                    <Badge className="absolute top-2.5 right-2.5 h-5.5 min-w-5.5 justify-center rounded-full bg-blue-600 px-1.5 text-[11px] font-semibold text-white tabular-nums">
                      {inCartQty}
                    </Badge>
                  )}

                  <div className="space-y-2.5">
                    <div
                      className={`flex size-10 items-center justify-center rounded-xl ${ACCENT_BOX[item.accent]}`}
                    >
                      <Package className="size-5" />
                    </div>

                    <div className="space-y-0.5">
                      <p className="line-clamp-2 text-sm font-semibold text-foreground group-hover:text-blue-600">
                        {item.name}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {item.category}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-2 border-t pt-2.5">
                    <div className="tabular-nums">
                      <p className="text-sm font-bold text-blue-600">
                        {formatUsd(item.price)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">
                        {formatKhr(item.price)}
                      </p>
                    </div>

                    {isOutOfStock ? (
                      <Badge
                        variant="secondary"
                        className="h-5 rounded-full bg-rose-500/10 px-1.5 text-[10px] text-rose-700"
                      >
                        {t.sales.outOfStock}
                      </Badge>
                    ) : (
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {item.stock} {t.sales.inStock}
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Right: Cart & Checkout Panel */}
      <Card className="sticky top-18 gap-0 overflow-hidden py-0 shadow-xs">
        <CardHeader className="flex flex-row items-center justify-between border-b px-4 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
              <ShoppingCart className="size-4" />
            </div>
            <CardTitle className="text-sm font-semibold">
              {t.sales.cartTitle}
            </CardTitle>
          </div>
          <Badge variant="secondary" className="rounded-full text-xs tabular-nums">
            {totalItemsCount} {t.sales.itemsCount}
          </Badge>
        </CardHeader>

        {/* Customer Selector */}
        <div className="border-b bg-muted/25 px-4 py-3">
          <div className="flex items-center gap-2">
            <User className="size-4 shrink-0 text-muted-foreground" />
            <Select
              value={customerId}
              onValueChange={(value) => {
                if (value) setCustomerId(value)
              }}
            >
              <SelectTrigger className="h-8 w-full bg-background text-xs">
                <SelectValue>{selectedCustomerName}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="walk-in">
                  {t.sales.walkInCustomer}
                </SelectItem>
                {INITIAL_CUSTOMERS.slice(0, 10).map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.name}
                    {customer.phoneNumber ? ` · ${customer.phoneNumber}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Cart Lines */}
        <ScrollArea className="h-[260px]">
          {cart.length === 0 ? (
            <div className="flex h-[250px] flex-col items-center justify-center gap-2 px-6 text-center">
              <div className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                <ShoppingCart className="size-5" />
              </div>
              <p className="text-sm font-medium text-foreground">
                {t.sales.emptyCartTitle}
              </p>
              <p className="text-xs text-muted-foreground">
                {t.sales.emptyCartDesc}
              </p>
            </div>
          ) : (
            <div className="divide-y px-4">
              {cart.map((line) => (
                <div
                  key={line.item.id}
                  className="flex items-center justify-between gap-2 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {line.item.name}
                    </p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {formatUsd(line.item.price)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleUpdateQty(line.item.id, -1)}
                      className="flex size-6 items-center justify-center rounded-md border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="size-3" />
                    </button>
                    <span className="w-7 text-center text-xs font-semibold tabular-nums">
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleUpdateQty(line.item.id, 1)}
                      className="flex size-6 items-center justify-center rounded-md border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                      aria-label="Increase quantity"
                    >
                      <Plus className="size-3" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="w-16 text-right text-sm font-semibold text-foreground tabular-nums">
                      {formatUsd(line.item.price * line.quantity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(line.item.id)}
                      className="rounded-md p-1 text-muted-foreground/70 transition-colors hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Remove ${line.item.name}`}
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        {/* Summary & Payment */}
        <div className="space-y-3.5 border-t bg-muted/20 p-4">
          {/* Discount Presets */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {t.sales.discount}
            </span>
            <div className="flex items-center gap-1">
              {DISCOUNT_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setDiscountPercent(pct)}
                  className={`h-6 rounded-md px-2 text-[11px] font-medium tabular-nums transition-colors ${
                    discountPercent === pct
                      ? "bg-blue-600 text-white"
                      : "border bg-background text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-muted-foreground">
              <span>{t.sales.subtotal}</span>
              <span className="tabular-nums">{formatUsd(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>
                  {t.sales.discount} ({discountPercent}%)
                </span>
                <span className="tabular-nums">
                  -{formatUsd(discountAmount)}
                </span>
              </div>
            )}
          </div>

          <Separator />

          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-foreground">
              {t.sales.total}
            </span>
            <div className="text-right tabular-nums">
              <p className="text-xl font-bold text-blue-600">
                {formatUsd(grandTotal)}
              </p>
              <p className="text-xs font-medium text-muted-foreground">
                {formatKhr(grandTotal)}
              </p>
            </div>
          </div>

          {/* Payment Method */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              {t.sales.paymentMethod}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: "cash", label: t.sales.cash, icon: Banknote },
                  { id: "khqr", label: t.sales.khqr, icon: QrCode },
                  { id: "card", label: t.sales.card, icon: CreditCard },
                ] as const
              ).map((method) => {
                const Icon = method.icon
                const active = paymentMethod === method.id
                return (
                  <button
                    key={method.id}
                    type="button"
                    onClick={() => setPaymentMethod(method.id)}
                    className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-all ${
                      active
                        ? "border-blue-600 bg-blue-600/10 text-blue-700 ring-1 ring-blue-600/20 dark:text-blue-300"
                        : "bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <Icon className="size-3.5" />
                    <span>{method.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Cash Tendered */}
          {paymentMethod === "cash" && (
            <div className="space-y-2 rounded-lg border bg-background p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {t.sales.amountReceived} ($)
                </span>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder={grandTotal.toFixed(2)}
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                  className="h-7 w-28 text-right text-xs font-semibold tabular-nums"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setAmountReceived(grandTotal.toFixed(2))}
                  className="h-6 rounded-md border bg-muted/60 px-2 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
                >
                  {t.sales.exact}
                </button>
                {QUICK_CASH_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountReceived(String(amt))}
                    className="h-6 rounded-md border bg-muted/60 px-2 text-[11px] font-medium text-foreground tabular-nums transition-colors hover:bg-muted"
                  >
                    ${amt}
                  </button>
                ))}
              </div>

              {amountReceived.trim() !== "" && (
                <div className="flex items-center justify-between border-t pt-1.5 text-xs">
                  <span className="text-muted-foreground">
                    {t.sales.changeDue}
                  </span>
                  <span className="font-semibold text-emerald-600 tabular-nums">
                    {formatUsd(changeDue)} · {formatKhr(changeDue)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-[auto_1fr] gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={handleClearCart}
              disabled={cart.length === 0}
              className="h-10 px-3"
            >
              {t.sales.clearCart}
            </Button>
            <Button
              type="button"
              onClick={handleCompleteSale}
              disabled={!canCheckout}
              className="h-10 gap-1.5 bg-blue-600 text-white shadow-xs hover:bg-blue-700"
            >
              <Receipt className="size-4" />
              <span>{t.sales.completeSale}</span>
            </Button>
          </div>
        </div>
      </Card>

      <SaleReceiptDialog
        sale={completedSale}
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        onNewSale={handleNewSale}
      />
    </div>
  )
}

export default SaleView
