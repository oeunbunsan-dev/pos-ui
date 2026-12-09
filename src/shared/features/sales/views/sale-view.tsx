"use client"

import * as React from "react"
import {
  Banknote,
  Barcode,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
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
import { toast } from "@/components/ui/toast"
import {
  isLikelyBarcode,
  useBarcodeScanner,
} from "@/hooks/use-barcode-scanner"
import { customerService } from "@/src/shared/apis/services/customer.service"
import type { CustomerApiRecord } from "@/src/shared/apis/services/customer.service"
import { itemService } from "@/src/shared/apis/services/item.service"
import type { ItemApiRecord } from "@/src/shared/apis/services/item.service"
import { saleService } from "@/src/shared/apis/services/sale.service"
import type { SaleApiRecord } from "@/src/shared/apis/services/sale.service"
import { resolveImageUrl } from "@/src/shared/apis/services/upload.service"
import { SaleReceiptDialog } from "@/src/shared/features/sales/components/sale-receipt-dialog"
import {
  formatKhr,
  formatUsd,
  type CartLine,
  type CompletedSale,
  type PaymentMethod,
  type SaleCatalogItem,
} from "@/src/shared/features/sales/data/sale-data"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { formatApiError } from "@/src/shared/utils/api-error"
import { devLog } from "@/src/shared/utils/logger"

const ACCENTS: SaleCatalogItem["accent"][] = [
  "blue",
  "emerald",
  "amber",
  "rose",
  "violet",
]

const ACCENT_BOX: Record<SaleCatalogItem["accent"], string> = {
  blue: "bg-blue-500/10 text-blue-600 ring-1 ring-blue-500/20",
  emerald: "bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/20",
  amber: "bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20",
  rose: "bg-rose-500/10 text-rose-600 ring-1 ring-rose-500/20",
  violet: "bg-violet-500/10 text-violet-600 ring-1 ring-violet-500/20",
}

const DISCOUNT_PRESETS = [0, 5, 10, 15] as const
const QUICK_CASH_AMOUNTS = [10, 20, 50, 100] as const
const CATALOG_PAGE_SIZE = 12

type PageToken = number | "ellipsis-left" | "ellipsis-right"

function getVisiblePages(current: number, total: number): PageToken[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1)
  }

  const pages: PageToken[] = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)

  if (start > 2) {
    pages.push("ellipsis-left")
  }
  for (let p = start; p <= end; p += 1) {
    pages.push(p)
  }
  if (end < total - 1) {
    pages.push("ellipsis-right")
  }
  pages.push(total)
  return pages
}

interface SaleCustomerOption {
  id: string
  name: string
  phoneNumber: string
}

function mapItemToCatalog(
  record: ItemApiRecord,
  index: number,
): SaleCatalogItem {
  const parsedPrice = Number(record.sellingPrice)
  return {
    id: record.id,
    name: record.name,
    upc: record.upc ?? "",
    category: record.categoryFullPath,
    price: Number.isNaN(parsedPrice) ? 0 : parsedPrice,
    stock: record.quantity,
    lowStockThreshold: record.lowStockThreshold ?? 5,
    imageUrl: record.imageUrl ?? null,
    accent: ACCENTS[index % ACCENTS.length],
  }
}

function mapCustomerOption(record: CustomerApiRecord): SaleCustomerOption {
  return {
    id: record.id,
    name: record.name,
    phoneNumber: record.phoneNumber ?? "",
  }
}

function mapSaleResponseToReceipt(
  record: SaleApiRecord,
  fallbackCart: CartLine[],
  fallbackCustomerName: string,
): CompletedSale {
  const createdDate = record.createdAt ? new Date(record.createdAt) : new Date()
  const formattedDate = Number.isNaN(createdDate.getTime())
    ? new Date().toLocaleString("en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : createdDate.toLocaleString("en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })

  const cartItemMap = new Map(fallbackCart.map((line) => [line.item.id, line.item]))
  const lines: CartLine[] =
    record.lines && record.lines.length > 0
      ? record.lines.map((line, idx) => {
          const existing = cartItemMap.get(line.itemId)
          const unitPrice = Number(line.unitPrice)
          return {
            item: existing ?? {
              id: line.itemId,
              name: line.itemName,
              upc: "",
              category: "",
              price: Number.isNaN(unitPrice) ? 0 : unitPrice,
              stock: null,
              accent: ACCENTS[idx % ACCENTS.length],
            },
            quantity: line.quantity,
          }
        })
      : fallbackCart

  return {
    invoiceNo: record.invoiceNo,
    date: formattedDate,
    customerName: record.customerName || fallbackCustomerName,
    paymentMethod: record.paymentMethod,
    lines,
    subtotal: Number(record.subtotal) || 0,
    discountPercent: Number(record.discountPercent) || 0,
    discountAmount: Number(record.discountAmount) || 0,
    total: Number(record.total) || 0,
    paid: Number(record.paid) || 0,
    change: Number(record.change) || 0,
  }
}

export function SaleView() {
  const { t } = useAppSettings()

  const [catalog, setCatalog] = React.useState<SaleCatalogItem[]>([])
  const [catalogTotal, setCatalogTotal] = React.useState(0)
  const [currentPage, setCurrentPage] = React.useState(1)
  const [totalPages, setTotalPages] = React.useState(1)
  const [isCatalogLoading, setIsCatalogLoading] = React.useState(false)
  const [apiCategories, setApiCategories] = React.useState<string[]>([])
  const [customers, setCustomers] = React.useState<SaleCustomerOption[]>([])
  const [refreshKey, setRefreshKey] = React.useState(0)
  const [hasCatalogError, setHasCatalogError] = React.useState(false)
  const [checkoutError, setCheckoutError] = React.useState("")
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [selectedCategory, setSelectedCategory] = React.useState<string>("all")
  const [inStockOnly, setInStockOnly] = React.useState(false)
  const [cart, setCart] = React.useState<CartLine[]>([])
  const [customerId, setCustomerId] = React.useState<string>("walk-in")
  const [discountPercent, setDiscountPercent] = React.useState<number>(0)
  const [paymentMethod, setPaymentMethod] =
    React.useState<PaymentMethod>("cash")
  const [amountReceived, setAmountReceived] = React.useState<string>("")
  const [completedSale, setCompletedSale] =
    React.useState<CompletedSale | null>(null)
  const [receiptOpen, setReceiptOpen] = React.useState(false)

  const searchInputRef = React.useRef<HTMLInputElement | null>(null)
  const scanAutoSubmitTimerRef = React.useRef<ReturnType<
    typeof setTimeout
  > | null>(null)
  const lastSearchInputTimeRef = React.useRef<number>(0)
  const rapidInputCountRef = React.useRef<number>(0)

  React.useEffect(() => {
    if (!receiptOpen) {
      searchInputRef.current?.focus({ preventScroll: true })
    }
  }, [receiptOpen])

  React.useEffect(() => {
    return () => {
      if (scanAutoSubmitTimerRef.current !== null) {
        clearTimeout(scanAutoSubmitTimerRef.current)
      }
    }
  }, [])

  React.useEffect(() => {
    if (receiptOpen) return

    const handlePointerUp = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement)) return
      if (
        target.closest(
          'input, textarea, select, [contenteditable="true"], [role="combobox"], [role="listbox"], [role="option"], [role="dialog"]'
        )
      ) {
        return
      }
      requestAnimationFrame(() => {
        const active = document.activeElement
        if (
          active instanceof HTMLElement &&
          active.matches(
            'input, textarea, select, [contenteditable="true"], [role="combobox"]'
          )
        ) {
          return
        }
        searchInputRef.current?.focus({ preventScroll: true })
      })
    }

    document.addEventListener("pointerup", handlePointerUp)
    return () => {
      document.removeEventListener("pointerup", handlePointerUp)
    }
  }, [receiptOpen])

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery)
      setCurrentPage(1)
    }, 250)
    return () => clearTimeout(timer)
  }, [searchQuery])

  React.useEffect(() => {
    let isCurrentRequest = true

    const fetchCategories = async () => {
      try {
        const records = await itemService.listItemCategories()
        if (isCurrentRequest && Array.isArray(records)) {
          const names = records
            .map((record) => (record.fullPath || record.name).trim())
            .filter(Boolean)
          setApiCategories(Array.from(new Set(names)))
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching categories for sales:", error)
        }
      }
    }

    void fetchCategories()

    return () => {
      isCurrentRequest = false
    }
  }, [])

  React.useEffect(() => {
    let isCurrentRequest = true

    const fetchCatalog = async () => {
      setIsCatalogLoading(true)
      try {
        const response = await itemService.listItems({
          search: debouncedSearch.trim() || undefined,
          category: selectedCategory === "all" ? undefined : selectedCategory,
          stockStatus: inStockOnly ? "in_stock" : undefined,
          page: currentPage,
          limit: CATALOG_PAGE_SIZE,
        })
        if (isCurrentRequest) {
          setCatalog(response.data.map(mapItemToCatalog))
          setCatalogTotal(response.meta.total)
          const nextTotalPages = Math.max(1, response.meta.totalPages)
          setTotalPages(nextTotalPages)
          setHasCatalogError(false)
          if (currentPage > nextTotalPages) {
            setCurrentPage(nextTotalPages)
          }
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching sales catalog:", error)
          setHasCatalogError(true)
        }
      } finally {
        if (isCurrentRequest) {
          setIsCatalogLoading(false)
        }
      }
    }

    void fetchCatalog()

    return () => {
      isCurrentRequest = false
    }
  }, [currentPage, debouncedSearch, inStockOnly, selectedCategory, refreshKey])

  React.useEffect(() => {
    let isCurrentRequest = true

    const fetchCustomers = async () => {
      try {
        const response = await customerService.listCustomers({
          page: 1,
          limit: 100,
        })
        if (isCurrentRequest) {
          setCustomers(response.data.map(mapCustomerOption))
        }
      } catch (error) {
        if (isCurrentRequest) {
          console.error("Error fetching customers for sales:", error)
        }
      }
    }

    void fetchCustomers()

    return () => {
      isCurrentRequest = false
    }
  }, [])

  const categories = React.useMemo(
    () =>
      Array.from(
        new Set([
          ...apiCategories,
          ...catalog.map((item) => item.category).filter(Boolean),
        ])
      ),
    [apiCategories, catalog]
  )

  const safePage = Math.min(currentPage, totalPages)
  const visiblePages = React.useMemo(
    () => getVisiblePages(safePage, totalPages),
    [safePage, totalPages]
  )
  const rangeStart =
    catalogTotal === 0 ? 0 : (safePage - 1) * CATALOG_PAGE_SIZE + 1
  const rangeEnd = Math.min(catalogTotal, safePage * CATALOG_PAGE_SIZE)

  const filteredProducts = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return catalog.filter((item) => {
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
  }, [catalog, searchQuery, selectedCategory])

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

  const handleAddToCart = React.useCallback((item: SaleCatalogItem) => {
    if (item.stock === 0) return
    setCheckoutError("")
    setCart((prev) => {
      const existing = prev.find((line) => line.item.id === item.id)
      if (existing) {
        if (item.stock !== null && existing.quantity >= item.stock) {
          return prev
        }
        return prev.map((line) =>
          line.item.id === item.id
            ? { ...line, quantity: line.quantity + 1 }
            : line
        )
      }
      return [...prev, { item, quantity: 1 }]
    })
  }, [])

  const handleBarcodeScan = React.useCallback(
    async (code: string) => {
      const trimmed = code.trim()
      if (!trimmed) return

      try {
        const record = await itemService.getItemByUpc(trimmed)
        const scannedItem = mapItemToCatalog(record, 0)
        const currentQty = cartQtyMap.get(scannedItem.id) ?? 0

        if (
          scannedItem.stock === 0 ||
          (scannedItem.stock !== null && currentQty >= scannedItem.stock)
        ) {
          toast.add({
            type: "warning",
            title: t.sales.barcodeOutOfStock,
            description: scannedItem.name,
          })
          return
        }

        handleAddToCart(scannedItem)
        toast.add({
          type: "success",
          title: scannedItem.name,
          description: formatUsd(scannedItem.price),
        })
      } catch (error) {
        console.error("Error looking up item by UPC:", error)
        toast.add({
          type: "error",
          title: t.sales.barcodeNotFound,
          description: trimmed,
        })
      }
    },
    [
      cartQtyMap,
      handleAddToCart,
      t.sales.barcodeNotFound,
      t.sales.barcodeOutOfStock,
    ]
  )

  useBarcodeScanner(
    (code) => {
      void handleBarcodeScan(code)
    },
    { enabled: !receiptOpen }
  )

  const clearScanAutoSubmit = React.useCallback(() => {
    if (scanAutoSubmitTimerRef.current !== null) {
      clearTimeout(scanAutoSubmitTimerRef.current)
      scanAutoSubmitTimerRef.current = null
    }
    rapidInputCountRef.current = 0
    lastSearchInputTimeRef.current = 0
  }, [])

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextValue = e.target.value
    const delta = nextValue.length - searchQuery.length
    setSearchQuery(nextValue)

    if (scanAutoSubmitTimerRef.current !== null) {
      clearTimeout(scanAutoSubmitTimerRef.current)
      scanAutoSubmitTimerRef.current = null
    }

    if (!nextValue.trim()) {
      clearScanAutoSubmit()
      return
    }

    const now = Date.now()
    const isBurst = delta >= 4
    const isRapidChar =
      delta > 0 &&
      lastSearchInputTimeRef.current > 0 &&
      now - lastSearchInputTimeRef.current <= 150

    if (isBurst) {
      rapidInputCountRef.current += delta
    } else if (isRapidChar) {
      rapidInputCountRef.current += delta
    } else {
      rapidInputCountRef.current = delta > 0 ? delta : 0
    }
    lastSearchInputTimeRef.current = now

    if (isLikelyBarcode(nextValue) && (isBurst || rapidInputCountRef.current >= 5)) {
      const candidate = nextValue.trim()
      scanAutoSubmitTimerRef.current = setTimeout(() => {
        clearScanAutoSubmit()
        setSearchQuery("")
        void handleBarcodeScan(candidate)
      }, 220)
    }
  }

  const handleSearchPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").trim()
    if (isLikelyBarcode(pasted)) {
      e.preventDefault()
      clearScanAutoSubmit()
      setSearchQuery("")
      void handleBarcodeScan(pasted)
    }
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return
    const query = searchQuery.trim()
    if (!query) return
    e.preventDefault()
    clearScanAutoSubmit()

    const exactBarcode = catalog.find(
      (item) => item.upc.toLowerCase() === query.toLowerCase()
    )
    if (exactBarcode) {
      const currentQty = cartQtyMap.get(exactBarcode.id) ?? 0
      if (
        exactBarcode.stock === 0 ||
        (exactBarcode.stock !== null && currentQty >= exactBarcode.stock)
      ) {
        toast.add({
          type: "warning",
          title: t.sales.barcodeOutOfStock,
          description: exactBarcode.name,
        })
      } else {
        handleAddToCart(exactBarcode)
        toast.add({
          type: "success",
          title: exactBarcode.name,
          description: formatUsd(exactBarcode.price),
        })
      }
      setSearchQuery("")
      return
    }

    void handleBarcodeScan(query)
    setSearchQuery("")
  }

  const handleUpdateQty = (itemId: string, delta: number) => {
    setCheckoutError("")
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.item.id !== itemId) return line
          const nextQty = line.quantity + delta
          if (line.item.stock !== null && nextQty > line.item.stock) {
            return line
          }
          return { ...line, quantity: nextQty }
        })
        .filter((line) => line.quantity > 0)
    )
  }

  const handleRemoveLine = (itemId: string) => {
    setCheckoutError("")
    setCart((prev) => prev.filter((line) => line.item.id !== itemId))
  }

  const handleClearCart = () => {
    setCart([])
    setDiscountPercent(0)
    setAmountReceived("")
    setCustomerId("walk-in")
    setCheckoutError("")
  }

  const selectedCustomerName = React.useMemo(() => {
    if (customerId === "walk-in") return t.sales.walkInCustomer
    const found = customers.find((c) => c.id === customerId)
    return found?.name ?? t.sales.walkInCustomer
  }, [customerId, customers, t.sales.walkInCustomer])

  const handleCompleteSale = async () => {
    if (!canCheckout || isSubmitting) return

    const paidAmount =
      paymentMethod === "cash"
        ? amountReceived.trim() === ""
          ? grandTotal
          : effectivePaid
        : grandTotal

    setCheckoutError("")
    setIsSubmitting(true)

    try {
      const response = await saleService.createSale({
        customerId: customerId === "walk-in" ? null : customerId,
        paymentMethod,
        discountPercent,
        paid: paidAmount,
        lines: cart.map((line) => ({
          itemId: line.item.id,
          quantity: line.quantity,
        })),
      })

      const receipt = mapSaleResponseToReceipt(
        response,
        cart,
        selectedCustomerName
      )
      setCompletedSale(receipt)
      setReceiptOpen(true)
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      devLog.error("Error completing sale:", error)
      const message = formatApiError(error, t.sales.checkoutError)
      setCheckoutError(message)
      toast.add({
        type: "error",
        title: t.sales.checkoutError,
        description: message,
      })
    } finally {
      setIsSubmitting(false)
    }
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
              ref={searchInputRef}
              value={searchQuery}
              onChange={handleSearchChange}
              onPaste={handleSearchPaste}
              onKeyDown={handleSearchKeyDown}
              placeholder={t.sales.searchPlaceholder}
              className="h-10 bg-muted/40 pr-10 pl-9 focus-visible:bg-background"
            />
            <Barcode className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground/60" />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all")
                setCurrentPage(1)
              }}
              className={`h-7 rounded-full px-3 text-xs font-medium transition-colors ${
                selectedCategory === "all"
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {t.sales.allCategories}
            </button>
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => {
                  setSelectedCategory(category)
                  setCurrentPage(1)
                }}
                className={`h-7 rounded-full px-3 text-xs font-medium transition-colors ${
                  selectedCategory === category
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {category}
              </button>
            ))}

            <button
              type="button"
              onClick={() => {
                setInStockOnly((prev) => !prev)
                setCurrentPage(1)
              }}
              aria-pressed={inStockOnly}
              className={`ml-auto h-7 rounded-full border px-3 text-xs font-medium transition-colors ${
                inStockOnly
                  ? "border-emerald-600/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {t.sales.inStockOnly}
            </button>
          </div>
        </div>

        {hasCatalogError && (
          <p role="alert" className="text-sm text-destructive">
            {t.sales.requestError}
          </p>
        )}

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
          <div
            className={`grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 lg:grid-cols-4 ${
              isCatalogLoading ? "opacity-60" : "opacity-100"
            }`}
          >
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
                    {resolveImageUrl(item.imageUrl) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={resolveImageUrl(item.imageUrl)}
                        alt={item.name}
                        className="size-10 rounded-xl border object-cover"
                      />
                    ) : (
                      <div
                        className={`flex size-10 items-center justify-center rounded-xl ${ACCENT_BOX[item.accent]}`}
                      >
                        <Package className="size-5" />
                      </div>
                    )}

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
                        className="h-5 rounded-full bg-rose-500/10 px-1.5 text-[10px] text-rose-700 dark:text-rose-300"
                      >
                        {t.sales.outOfStock}
                      </Badge>
                    ) : item.stock !== null &&
                      item.stock <= (item.lowStockThreshold ?? 5) ? (
                      <Badge
                        variant="secondary"
                        className="h-5 rounded-full bg-amber-500/15 px-1.5 text-[10px] font-medium text-amber-700 tabular-nums dark:text-amber-300"
                      >
                        {item.stock} {t.sales.lowStock}
                      </Badge>
                    ) : item.stock !== null ? (
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {item.stock} {t.sales.inStock}
                      </span>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </div>
        )}

        {/* Catalog Pagination */}
        {catalogTotal > 0 && (
          <div className="flex flex-col items-center justify-between gap-2.5 rounded-xl border bg-card px-4 py-2.5 shadow-2xs sm:flex-row">
            <span className="text-xs text-muted-foreground tabular-nums">
              {rangeStart}–{rangeEnd} / {catalogTotal.toLocaleString()}{" "}
              {t.sales.itemsCount}
            </span>

            {totalPages > 1 && (
              <div className="flex items-center overflow-hidden rounded-lg border bg-background">
                <button
                  type="button"
                  disabled={safePage <= 1 || isCatalogLoading}
                  onClick={() => setCurrentPage(1)}
                  className="flex h-8 min-w-8 items-center justify-center border-r px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                  aria-label="First page"
                >
                  <ChevronsLeft className="size-3.5" />
                </button>
                <button
                  type="button"
                  disabled={safePage <= 1 || isCatalogLoading}
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  className="flex h-8 min-w-8 items-center justify-center border-r px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="size-3.5" />
                </button>

                {visiblePages.map((token) =>
                  typeof token === "number" ? (
                    <button
                      key={token}
                      type="button"
                      disabled={isCatalogLoading}
                      onClick={() => setCurrentPage(token)}
                      className={`flex h-8 min-w-8 items-center justify-center px-2.5 text-xs font-medium tabular-nums transition-colors ${
                        safePage === token
                          ? "bg-blue-600 text-white"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      }`}
                    >
                      {token}
                    </button>
                  ) : (
                    <span
                      key={token}
                      className="flex h-8 min-w-7 items-center justify-center text-xs text-muted-foreground select-none"
                    >
                      …
                    </span>
                  )
                )}

                <button
                  type="button"
                  disabled={safePage >= totalPages || isCatalogLoading}
                  onClick={() =>
                    setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                  }
                  className="flex h-8 min-w-8 items-center justify-center border-l px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="size-3.5" />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages || isCatalogLoading}
                  onClick={() => setCurrentPage(totalPages)}
                  className="flex h-8 min-w-8 items-center justify-center border-l px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                  aria-label="Last page"
                >
                  <ChevronsRight className="size-3.5" />
                </button>
              </div>
            )}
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
                {customers.map((customer) => (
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

          {checkoutError && (
            <p role="alert" className="text-xs text-destructive">
              {checkoutError}
            </p>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-[auto_1fr] gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={handleClearCart}
              disabled={cart.length === 0 || isSubmitting}
              className="h-10 px-3"
            >
              {t.sales.clearCart}
            </Button>
            <Button
              type="button"
              onClick={() => void handleCompleteSale()}
              disabled={!canCheckout || isSubmitting}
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
