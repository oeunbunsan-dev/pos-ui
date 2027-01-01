"use client"

import * as React from "react"
import {
  Barcode,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Minus,
  Package,
  PauseCircle,
  Plus,
  Receipt,
  Search,
  ShoppingCart,
  Tag,
  Trash2,
  User,
  UserPlus,
  X,
  ZoomIn,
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
import { toast } from "@/components/ui/toast"
import {
  isLikelyBarcode,
  useBarcodeScanner,
} from "@/hooks/use-barcode-scanner"
import { authService } from "@/src/shared/apis/services/auth.service"
import { customerService } from "@/src/shared/apis/services/customer.service"
import type { CustomerApiRecord } from "@/src/shared/apis/services/customer.service"
import { itemService } from "@/src/shared/apis/services/item.service"
import type { ItemApiRecord } from "@/src/shared/apis/services/item.service"
import { formatStockBreakdown } from "@/src/shared/features/items/utils/stock-breakdown"
import { saleService } from "@/src/shared/apis/services/sale.service"
import type {
  HeldSaleApiRecord,
  SaleApiRecord,
} from "@/src/shared/apis/services/sale.service"
import { resolveImageUrl } from "@/src/shared/apis/services/upload.service"
import {
  CustomerFormDialog,
  type CustomerFormValues,
} from "@/src/shared/features/customer/components/customer-form-dialog"
import {
  PauseSaleDialog,
  PausedSalesSheet,
  ResumeConflictDialog,
} from "@/src/shared/features/sales/components/paused-sales-dialogs"
import { SaleImagePreviewDialog } from "@/src/shared/features/sales/components/sale-image-preview-dialog"
import { SaleReceiptDialog } from "@/src/shared/features/sales/components/sale-receipt-dialog"
import {
  computeCartLineKhrPricing,
  computeCartLinePricing,
  computeCartTotalsKhr,
  formatKhr,
  formatKhrAmount,
  formatUsd,
  toKhrAmount,
  type CartLine,
  type CompletedSale,
  type LineDiscountType,
  type SaleCatalogItem,
  type SaleCurrency,
  type SaleItemUnit,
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

const QUICK_CASH_AMOUNTS = [10, 20, 50, 100] as const
const QUICK_CASH_AMOUNTS_KHR = [5000, 10000, 20000, 50000, 100000] as const
const CATALOG_PAGE_SIZE = 12
// Temporarily deactivate stock checks & UI on /sales; set to true to re-enable
const SALES_STOCK_ENABLED = false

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
  address: string
  debtBalance: number
}

function makeLineKey(itemId: string, unitId: string | null): string {
  return `${itemId}::${unitId ?? "base"}`
}

function getDefaultSaleUnit(item: SaleCatalogItem): SaleItemUnit | null {
  const units = item.units ?? []
  if (units.length === 0) return null
  return (
    units.find((u) => u.isDefaultSale) ??
    units.find((u) => u.isBaseUnit) ??
    units[0] ??
    null
  )
}

function mapItemToCatalog(
  record: ItemApiRecord,
  index: number,
): SaleCatalogItem {
  const parsedPrice = Number(record.sellingPrice)
  const mappedUnits: SaleItemUnit[] = (record.units ?? []).map((u) => ({
    id: u.id,
    unitName: u.unitName,
    conversionFactor: u.conversionFactor,
    barcode: u.barcode ?? null,
    costPrice: Number(u.costPrice) || 0,
    sellingPrice: Number(u.sellingPrice) || 0,
    isBaseUnit: u.isBaseUnit,
    isDefaultSale: u.isDefaultSale,
    isDefaultReceive: u.isDefaultReceive,
  }))
  return {
    id: record.id,
    name: record.name,
    upc: record.upc ?? "",
    category: record.categoryFullPath,
    baseUnit: record.baseUnit ?? "pcs",
    price: Number.isNaN(parsedPrice) ? 0 : parsedPrice,
    stock: record.quantity,
    lowStockThreshold: record.lowStockThreshold ?? 5,
    imageUrl: record.imageUrl ?? null,
    accent: ACCENTS[index % ACCENTS.length],
    units: mappedUnits,
  }
}

function mapCustomerOption(record: CustomerApiRecord): SaleCustomerOption {
  const addressParts = [record.address1, record.location]
    .map((v) => v?.trim())
    .filter(Boolean)
  const parsedDebt = Number(record.debtBalance ?? 0)
  return {
    id: record.id,
    name: record.name,
    phoneNumber: record.phoneNumber ?? "",
    address: addressParts.join(", "),
    debtBalance: Number.isNaN(parsedDebt) ? 0 : Math.max(0, parsedDebt),
  }
}

function mapSaleResponseToReceipt(
  record: SaleApiRecord,
  fallbackCart: CartLine[],
  fallbackCustomer: { name: string; address: string; phone: string },
  fallbackKhrRate: number,
  sellerName?: string,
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
        const safePrice = Number.isNaN(unitPrice) ? 0 : unitPrice
        const unitId = line.itemUnitId ?? null
        const parsedDiscVal = Number(line.discountValue ?? 0)
        const parsedDiscAmt = Number(line.discountAmount ?? 0)
        return {
          lineKey: `${line.id}-${idx}`,
          item: existing ?? {
            id: line.itemId,
            name: line.itemName,
            upc: "",
            category: "",
            baseUnit: line.unitName ?? "pcs",
            price: safePrice,
            stock: null,
            accent: ACCENTS[idx % ACCENTS.length],
          },
          unitId,
          unitName: line.unitName ?? existing?.baseUnit ?? "pcs",
          conversionFactor: line.conversionFactor ?? 1,
          unitPrice: safePrice,
          quantity: line.quantity,
          discountType: line.discountType === "amount" ? "amount" : "percent",
          discountValue: Number.isFinite(parsedDiscVal) ? parsedDiscVal : 0,
          discountAmount: Number.isFinite(parsedDiscAmt) ? parsedDiscAmt : 0,
        }
      })
      : fallbackCart

  const computedSubtotal = lines.reduce(
    (sum, line) => sum + computeCartLinePricing(line).netTotal,
    0,
  )
  const parsedSubtotal = Number(record.subtotal)
  const safeSubtotal = Number.isFinite(parsedSubtotal)
    ? parsedSubtotal
    : computedSubtotal
  const parsedDiscountPct = Number(record.discountPercent)
  const safeDiscountPct = Number.isFinite(parsedDiscountPct)
    ? parsedDiscountPct
    : 0
  const parsedDiscountAmt = Number(record.discountAmount)
  const safeDiscountAmt = Number.isFinite(parsedDiscountAmt)
    ? parsedDiscountAmt
    : (safeSubtotal * safeDiscountPct) / 100
  const parsedTotal = Number(record.total)
  const safeTotal = Number.isFinite(parsedTotal)
    ? parsedTotal
    : Math.max(0, safeSubtotal - safeDiscountAmt)
  const parsedPreviousDebt = Number(record.previousDebt ?? 0)
  const safePreviousDebt = Number.isFinite(parsedPreviousDebt)
    ? parsedPreviousDebt
    : 0
  const parsedTotalDebt = Number(record.totalDebt)
  const safeTotalDebt =
    record.totalDebt !== undefined && Number.isFinite(parsedTotalDebt)
      ? parsedTotalDebt
      : safeTotal + safePreviousDebt
  const parsedPaid = Number(record.paid)
  const safePaid = Number.isFinite(parsedPaid) ? parsedPaid : safeTotal
  const parsedRemainingDebt = Number(record.remainingDebt)
  const safeRemainingDebt =
    record.remainingDebt !== undefined && Number.isFinite(parsedRemainingDebt)
      ? parsedRemainingDebt
      : Math.max(0, safeTotalDebt - safePaid)
  const parsedChange = Number(record.change)
  const safeChange = Number.isFinite(parsedChange)
    ? parsedChange
    : Math.max(0, safePaid - safeTotalDebt)

  return {
    invoiceNo: record.invoiceNo,
    date: formattedDate,
    createdAt: record.createdAt,
    customerName: record.customerName || fallbackCustomer.name,
    customerAddress: fallbackCustomer.address,
    customerPhone: fallbackCustomer.phone,
    sellerName: record.employeeName || sellerName,
    paymentMethod: record.paymentMethod,
    lines,
    subtotal: safeSubtotal,
    discountPercent: safeDiscountPct,
    discountAmount: safeDiscountAmt,
    total: safeTotal,
    previousDebt: safePreviousDebt,
    totalDebt: safeTotalDebt,
    remainingDebt: safeRemainingDebt,
    khrRate: record.khrRate ?? fallbackKhrRate,
    paid: safePaid,
    change: safeChange,
  }
}

export function SaleView() {
  const { t, khrRate } = useAppSettings()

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
  const [openDiscountLineKey, setOpenDiscountLineKey] = React.useState<
    string | null
  >(null)
  const [currency, setCurrency] = React.useState<SaleCurrency>("khr")
  const [amountReceivedUsd, setAmountReceivedUsd] = React.useState<string>("")
  const [amountReceivedKhr, setAmountReceivedKhr] = React.useState<string>("")
  const [completedSale, setCompletedSale] =
    React.useState<CompletedSale | null>(null)
  const [receiptOpen, setReceiptOpen] = React.useState(false)
  const [confirmSaleOpen, setConfirmSaleOpen] = React.useState(false)
  const [createCustomerOpen, setCreateCustomerOpen] = React.useState(false)
  const [previewItem, setPreviewItem] = React.useState<SaleCatalogItem | null>(
    null
  )
  const [sellerName, setSellerName] = React.useState<string>("")
  const [heldSales, setHeldSales] = React.useState<HeldSaleApiRecord[]>([])
  const [activeHeldSale, setActiveHeldSale] = React.useState<{
    id: string
    holdCode: string
    note: string | null
  } | null>(null)
  const [pauseDialogOpen, setPauseDialogOpen] = React.useState(false)
  const [pausedSheetOpen, setPausedSheetOpen] = React.useState(false)
  const [pendingResumeSale, setPendingResumeSale] =
    React.useState<HeldSaleApiRecord | null>(null)
  const [isHoldingSale, setIsHoldingSale] = React.useState(false)
  const [resumingHeldId, setResumingHeldId] = React.useState<string | null>(
    null
  )
  const [discardingHeldId, setDiscardingHeldId] = React.useState<string | null>(
    null
  )
  const previewOpen = previewItem !== null
  const anyOverlayOpen =
    receiptOpen ||
    createCustomerOpen ||
    confirmSaleOpen ||
    previewOpen ||
    pauseDialogOpen ||
    pausedSheetOpen ||
    pendingResumeSale !== null

  const fetchHeldSales = React.useCallback(async () => {
    try {
      const list = await saleService.listHeldSales()
      setHeldSales(list)
    } catch (error) {
      devLog.error("Error fetching paused sales:", error)
    }
  }, [])

  React.useEffect(() => {
    let isCurrentRequest = true

    const loadHeldSales = async () => {
      try {
        const list = await saleService.listHeldSales()
        if (isCurrentRequest) {
          setHeldSales(list)
        }
      } catch (error) {
        if (isCurrentRequest) {
          devLog.error("Error fetching paused sales:", error)
        }
      }
    }

    void loadHeldSales()

    return () => {
      isCurrentRequest = false
    }
  }, [refreshKey])

  React.useEffect(() => {
    let active = true
    authService
      .getMe()
      .then((me) => {
        if (active && me?.name) {
          setSellerName(me.name)
        }
      })
      .catch(() => {
        // Ignore if unauthenticated; invoice falls back to default seller name
      })
    return () => {
      active = false
    }
  }, [])

  const searchInputRef = React.useRef<HTMLInputElement | null>(null)
  const categoryScrollRef = React.useRef<HTMLDivElement | null>(null)
  const [canScrollCategoriesLeft, setCanScrollCategoriesLeft] =
    React.useState(false)
  const [canScrollCategoriesRight, setCanScrollCategoriesRight] =
    React.useState(false)
  const scanAutoSubmitTimerRef = React.useRef<ReturnType<
    typeof setTimeout
  > | null>(null)
  const lastSearchInputTimeRef = React.useRef<number>(0)
  const rapidInputCountRef = React.useRef<number>(0)

  React.useEffect(() => {
    if (!anyOverlayOpen) {
      searchInputRef.current?.focus({ preventScroll: true })
    }
  }, [anyOverlayOpen])

  React.useEffect(() => {
    const handleShortcutKeyDown = (event: KeyboardEvent) => {
      if (anyOverlayOpen) return
      if (event.key === "F8" && cart.length > 0 && !isSubmitting) {
        event.preventDefault()
        setPauseDialogOpen(true)
      } else if (event.key === "F9") {
        event.preventDefault()
        void fetchHeldSales()
        setPausedSheetOpen(true)
      }
    }
    window.addEventListener("keydown", handleShortcutKeyDown)
    return () => window.removeEventListener("keydown", handleShortcutKeyDown)
  }, [anyOverlayOpen, cart.length, fetchHeldSales, isSubmitting])

  React.useEffect(() => {
    return () => {
      if (scanAutoSubmitTimerRef.current !== null) {
        clearTimeout(scanAutoSubmitTimerRef.current)
      }
    }
  }, [])

  React.useEffect(() => {
    if (anyOverlayOpen) return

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
  }, [anyOverlayOpen])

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
  }, [refreshKey])

  React.useEffect(() => {
    let isCurrentRequest = true

    const fetchCatalog = async () => {
      setIsCatalogLoading(true)
      try {
        const response = await itemService.listItems({
          search: debouncedSearch.trim() || undefined,
          category: selectedCategory === "all" ? undefined : selectedCategory,
          stockStatus: SALES_STOCK_ENABLED && inStockOnly ? "in_stock" : undefined,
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
  }, [refreshKey])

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

  const updateCategoryScrollState = React.useCallback(() => {
    const el = categoryScrollRef.current
    if (!el) return
    const { scrollLeft, scrollWidth, clientWidth } = el
    setCanScrollCategoriesLeft(scrollLeft > 2)
    setCanScrollCategoriesRight(scrollLeft + clientWidth < scrollWidth - 2)
  }, [])

  React.useEffect(() => {
    const el = categoryScrollRef.current
    if (!el) return
    const frame = requestAnimationFrame(updateCategoryScrollState)
    const observer = new ResizeObserver(updateCategoryScrollState)
    observer.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [categories, updateCategoryScrollState])

  const handleScrollCategories = (direction: "left" | "right") => {
    const el = categoryScrollRef.current
    if (!el) return
    const delta = Math.max(200, Math.round(el.clientWidth * 0.6))
    el.scrollBy({
      left: direction === "left" ? -delta : delta,
      behavior: "smooth",
    })
  }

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

  const cartBaseQtyMap = React.useMemo(() => {
    const map = new Map<string, number>()
    for (const line of cart) {
      const prev = map.get(line.item.id) ?? 0
      map.set(line.item.id, prev + line.quantity * line.conversionFactor)
    }
    return map
  }, [cart])

  const cartQtyMap = React.useMemo(() => {
    const map = new Map<string, number>()
    for (const line of cart) {
      map.set(line.item.id, (map.get(line.item.id) ?? 0) + line.quantity)
    }
    return map
  }, [cart])

  const cartLineQtyMap = React.useMemo(() => {
    const map = new Map<string, number>()
    for (const line of cart) {
      map.set(line.lineKey, line.quantity)
    }
    return map
  }, [cart])

  const totalItemsCount = React.useMemo(
    () => cart.reduce((sum, line) => sum + line.quantity, 0),
    [cart]
  )

  const subtotal = React.useMemo(
    () =>
      cart.reduce(
        (sum, line) => sum + computeCartLinePricing(line).netTotal,
        0
      ),
    [cart]
  )

  const isRegisteredCustomer = customerId !== "walk-in"
  const selectedCustomer = React.useMemo(() => {
    if (customerId === "walk-in") {
      return {
        name: t.sales.walkInCustomer,
        address: "",
        phone: "",
        debtBalance: 0,
      }
    }
    const found = customers.find((c) => c.id === customerId)
    return {
      name: found?.name ?? t.sales.walkInCustomer,
      address: found?.address ?? "",
      phone: found?.phoneNumber ?? "",
      debtBalance: found?.debtBalance ?? 0,
    }
  }, [customerId, customers, t.sales.walkInCustomer])

  const isKhr = currency === "khr"
  const grandTotal = Math.max(0, subtotal)
  const oldDebt = isRegisteredCustomer ? selectedCustomer.debtBalance : 0
  const totalWithDebt = grandTotal + oldDebt

  const grandTotalKhr = React.useMemo(
    () => computeCartTotalsKhr(cart, khrRate).totalKhr,
    [cart, khrRate]
  )
  const totalWithDebtKhr =
    oldDebt > 0 ? grandTotalKhr + toKhrAmount(oldDebt, khrRate) : grandTotalKhr

  const formatPrice = React.useCallback(
    (usdAmount: number) =>
      isKhr ? formatKhr(usdAmount, khrRate) : formatUsd(usdAmount),
    [isKhr, khrRate]
  )

  const hasUsdInput = amountReceivedUsd.trim() !== ""
  const hasKhrInput = amountReceivedKhr.trim() !== ""
  const hasCustomPaid = hasUsdInput || hasKhrInput

  const parsedReceivedUsd = Number.parseFloat(amountReceivedUsd)
  const safeReceivedUsd =
    hasUsdInput && !Number.isNaN(parsedReceivedUsd)
      ? Math.max(0, parsedReceivedUsd)
      : 0

  const parsedReceivedKhr = Number.parseFloat(amountReceivedKhr)
  const safeReceivedKhr =
    hasKhrInput && !Number.isNaN(parsedReceivedKhr)
      ? Math.max(0, parsedReceivedKhr)
      : 0

  const isMixedPayment =
    hasUsdInput && hasKhrInput && safeReceivedUsd > 0 && safeReceivedKhr > 0

  const remainingAfterUsd = Math.max(0, grandTotal - safeReceivedUsd)
  const remainingAfterUsdKhr = toKhrAmount(remainingAfterUsd, khrRate)
  const remainingDebtAfterUsd = Math.max(0, totalWithDebt - safeReceivedUsd)
  const remainingDebtAfterUsdKhr = toKhrAmount(remainingDebtAfterUsd, khrRate)

  const effectivePaidKhr = !hasCustomPaid
    ? grandTotalKhr
    : hasUsdInput && !hasKhrInput
      ? toKhrAmount(safeReceivedUsd, khrRate)
      : !hasUsdInput && hasKhrInput
        ? Math.round(safeReceivedKhr)
        : toKhrAmount(safeReceivedUsd, khrRate) + Math.round(safeReceivedKhr)

  const effectivePaid = !hasCustomPaid
    ? grandTotal
    : hasUsdInput && !hasKhrInput
      ? safeReceivedUsd
      : !hasUsdInput && hasKhrInput
        ? Math.round(safeReceivedKhr) === grandTotalKhr
          ? grandTotal
          : isRegisteredCustomer &&
            oldDebt > 0 &&
            Math.round(safeReceivedKhr) === totalWithDebtKhr
            ? totalWithDebt
            : Number((safeReceivedKhr / khrRate).toFixed(2))
        : Math.round(safeReceivedKhr) === remainingAfterUsdKhr &&
          safeReceivedUsd <= grandTotal
          ? grandTotal
          : isRegisteredCustomer &&
            oldDebt > 0 &&
            Math.round(safeReceivedKhr) === remainingDebtAfterUsdKhr &&
            safeReceivedUsd <= totalWithDebt
            ? totalWithDebt
            : Number((safeReceivedUsd + safeReceivedKhr / khrRate).toFixed(2))

  const shortfallUsd = hasCustomPaid
    ? Math.max(0, Number((grandTotal - effectivePaid).toFixed(2)))
    : 0
  const shortfallKhr = hasCustomPaid ? toKhrAmount(shortfallUsd, khrRate) : 0

  const remainingDebtDue = isRegisteredCustomer
    ? Math.max(0, Number((totalWithDebt - effectivePaid).toFixed(2)))
    : 0
  const remainingDebtDueKhr = isRegisteredCustomer
    ? Math.max(0, totalWithDebtKhr - effectivePaidKhr)
    : 0

  const isExactKhrOnly = !hasUsdInput && hasKhrInput
  const changeDueKhr = isExactKhrOnly
    ? Math.max(0, effectivePaidKhr - totalWithDebtKhr)
    : toKhrAmount(Math.max(0, effectivePaid - totalWithDebt), khrRate)
  const changeDue = isExactKhrOnly
    ? changeDueKhr / khrRate
    : Math.max(0, Number((effectivePaid - totalWithDebt).toFixed(2)))

  const canCheckout = cart.length > 0
  const canConfirmSale =
    canCheckout &&
    (isRegisteredCustomer ||
      !hasCustomPaid ||
      (isExactKhrOnly
        ? effectivePaidKhr >= grandTotalKhr
        : effectivePaid >= grandTotal))

  const handleCurrencyChange = (nextCurrency: SaleCurrency) => {
    if (nextCurrency === currency) return
    setCurrency(nextCurrency)
  }

  const handleAddToCart = React.useCallback(
    (
      item: SaleCatalogItem,
      explicitUnit?: SaleItemUnit | null,
      addQty = 1
    ) => {
      if (SALES_STOCK_ENABLED && item.stock === 0) return
      const safeAddQty = Math.max(1, Math.floor(addQty))
      const chosenUnit = explicitUnit ?? getDefaultSaleUnit(item)
      const unitId = chosenUnit?.id ?? null
      const unitName = chosenUnit?.unitName ?? item.baseUnit ?? "pcs"
      const conversionFactor = chosenUnit?.conversionFactor ?? 1
      const unitPrice = chosenUnit ? chosenUnit.sellingPrice : item.price
      const lineKey = makeLineKey(item.id, unitId)

      setCheckoutError("")
      setCart((prev) => {
        if (SALES_STOCK_ENABLED && item.stock !== null) {
          const currentBaseQty = prev
            .filter((l) => l.item.id === item.id)
            .reduce((sum, l) => sum + l.quantity * l.conversionFactor, 0)
          if (currentBaseQty + conversionFactor * safeAddQty > item.stock) {
            toast.add({
              type: "warning",
              title: t.sales.barcodeOutOfStock,
              description: `${item.name} (${unitName})`,
            })
            return prev
          }
        }

        const existing = prev.find((line) => line.lineKey === lineKey)
        if (existing) {
          return prev.map((line) =>
            line.lineKey === lineKey
              ? { ...line, quantity: line.quantity + safeAddQty }
              : line
          )
        }
        return [
          ...prev,
          {
            lineKey,
            item,
            unitId,
            unitName,
            conversionFactor,
            unitPrice,
            quantity: safeAddQty,
          },
        ]
      })
    },
    [t.sales.barcodeOutOfStock]
  )

  const handleBarcodeScan = React.useCallback(
    async (code: string, addQty = 1) => {
      const trimmed = code.trim()
      if (!trimmed) return
      const safeAddQty = Math.max(1, Math.floor(addQty))

      try {
        const record = await itemService.getItemByUpc(trimmed)
        const scannedItem = mapItemToCatalog(record, 0)
        const matchedUnit: SaleItemUnit | null = record.matchedUnit
          ? {
            id: record.matchedUnit.id,
            unitName: record.matchedUnit.unitName,
            conversionFactor: record.matchedUnit.conversionFactor,
            barcode: record.matchedUnit.barcode ?? null,
            costPrice: Number(record.matchedUnit.costPrice) || 0,
            sellingPrice: Number(record.matchedUnit.sellingPrice) || 0,
            isBaseUnit: record.matchedUnit.isBaseUnit,
            isDefaultSale: record.matchedUnit.isDefaultSale,
            isDefaultReceive: record.matchedUnit.isDefaultReceive,
          }
          : getDefaultSaleUnit(scannedItem)

        const neededBase = (matchedUnit?.conversionFactor ?? 1) * safeAddQty
        const currentBaseQty = cartBaseQtyMap.get(scannedItem.id) ?? 0

        if (
          SALES_STOCK_ENABLED &&
          (scannedItem.stock === 0 ||
            (scannedItem.stock !== null &&
              currentBaseQty + neededBase > scannedItem.stock))
        ) {
          toast.add({
            type: "warning",
            title: t.sales.barcodeOutOfStock,
            description: scannedItem.name,
          })
          return
        }

        handleAddToCart(scannedItem, matchedUnit, safeAddQty)
        const displayPrice = matchedUnit
          ? matchedUnit.sellingPrice
          : scannedItem.price
        const unitLabel = matchedUnit ? ` (${matchedUnit.unitName})` : ""
        const qtyPrefix = safeAddQty > 1 ? `${safeAddQty}× ` : ""
        toast.add({
          type: "success",
          title: `${qtyPrefix}${scannedItem.name}${unitLabel}`,
          description: formatPrice(displayPrice * safeAddQty),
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
      cartBaseQtyMap,
      formatPrice,
      handleAddToCart,
      t.sales.barcodeNotFound,
      t.sales.barcodeOutOfStock,
    ]
  )

  useBarcodeScanner(
    (code) => {
      void handleBarcodeScan(code)
    },
    { enabled: !anyOverlayOpen }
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
    const rawQuery = searchQuery.trim()
    if (!rawQuery) return
    e.preventDefault()
    clearScanAutoSubmit()

    // Support multiplier prefix like "10*885123456" or "5x 885123456"
    let multiplier = 1
    let query = rawQuery
    const multMatch = /^(\d{1,4})\s*[*xX]\s*(.+)$/.exec(rawQuery)
    if (multMatch) {
      const parsedMult = Number.parseInt(multMatch[1]!, 10)
      if (Number.isFinite(parsedMult) && parsedMult >= 1) {
        multiplier = parsedMult
        query = multMatch[2]!.trim()
      }
    }
    if (!query) return

    const lowerQuery = query.toLowerCase()
    let matchedCatalogItem: SaleCatalogItem | undefined
    let matchedCatalogUnit: SaleItemUnit | null = null

    for (const item of catalog) {
      const unitMatch = item.units?.find(
        (u) => u.barcode && u.barcode.toLowerCase() === lowerQuery
      )
      if (unitMatch) {
        matchedCatalogItem = item
        matchedCatalogUnit = unitMatch
        break
      }
      if (item.upc.toLowerCase() === lowerQuery) {
        matchedCatalogItem = item
        matchedCatalogUnit = getDefaultSaleUnit(item)
        break
      }
    }

    if (matchedCatalogItem) {
      const neededBase = (matchedCatalogUnit?.conversionFactor ?? 1) * multiplier
      const currentBaseQty = cartBaseQtyMap.get(matchedCatalogItem.id) ?? 0
      if (
        SALES_STOCK_ENABLED &&
        (matchedCatalogItem.stock === 0 ||
          (matchedCatalogItem.stock !== null &&
            currentBaseQty + neededBase > matchedCatalogItem.stock))
      ) {
        toast.add({
          type: "warning",
          title: t.sales.barcodeOutOfStock,
          description: matchedCatalogItem.name,
        })
      } else {
        handleAddToCart(matchedCatalogItem, matchedCatalogUnit, multiplier)
        const unitPrice = matchedCatalogUnit
          ? matchedCatalogUnit.sellingPrice
          : matchedCatalogItem.price
        const unitLabel = matchedCatalogUnit
          ? ` (${matchedCatalogUnit.unitName})`
          : ""
        const qtyPrefix = multiplier > 1 ? `${multiplier}× ` : ""
        toast.add({
          type: "success",
          title: `${qtyPrefix}${matchedCatalogItem.name}${unitLabel}`,
          description: formatPrice(unitPrice * multiplier),
        })
      }
      setSearchQuery("")
      return
    }

    void handleBarcodeScan(query, multiplier)
    setSearchQuery("")
  }

  const handleSetQty = (lineKey: string, nextQtyRaw: number) => {
    setCheckoutError("")
    const nextQty = Math.floor(nextQtyRaw)
    if (!Number.isFinite(nextQty)) return
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((line) => line.lineKey !== lineKey))
      return
    }
    setCart((prev) =>
      prev.map((line) => {
        if (line.lineKey !== lineKey) return line
        if (SALES_STOCK_ENABLED && line.item.stock !== null) {
          const otherBaseQty = prev
            .filter((l) => l.item.id === line.item.id && l.lineKey !== lineKey)
            .reduce((sum, l) => sum + l.quantity * l.conversionFactor, 0)
          const maxForLine = Math.floor(
            Math.max(0, line.item.stock - otherBaseQty) / line.conversionFactor
          )
          if (nextQty > maxForLine) {
            toast.add({
              type: "warning",
              title: t.sales.barcodeOutOfStock,
              description: `${line.item.name} (${line.unitName}) — max ${maxForLine}`,
            })
            return maxForLine > 0 ? { ...line, quantity: maxForLine } : line
          }
        }
        return { ...line, quantity: nextQty }
      })
    )
  }

  const handleConvertToLargerUnit = (
    lineKey: string,
    targetUnit: SaleItemUnit
  ) => {
    setCheckoutError("")
    setCart((prev) => {
      const source = prev.find((l) => l.lineKey === lineKey)
      if (!source || targetUnit.conversionFactor <= source.conversionFactor) {
        return prev
      }
      const totalSourceBase = source.quantity * source.conversionFactor
      const fullTargetQty = Math.floor(
        totalSourceBase / targetUnit.conversionFactor
      )
      if (fullTargetQty <= 0) return prev
      const remainingBase = totalSourceBase % targetUnit.conversionFactor
      const remainingSourceQty = Math.floor(
        remainingBase / source.conversionFactor
      )

      const targetLineKey = makeLineKey(source.item.id, targetUnit.id)
      const existingTarget = prev.find((l) => l.lineKey === targetLineKey)

      const nextCart: CartLine[] = []
      for (const line of prev) {
        if (line.lineKey === lineKey) {
          if (remainingSourceQty > 0) {
            nextCart.push({ ...line, quantity: remainingSourceQty })
          }
        } else if (line.lineKey === targetLineKey) {
          nextCart.push({ ...line, quantity: line.quantity + fullTargetQty })
        } else {
          nextCart.push(line)
        }
      }

      if (!existingTarget) {
        nextCart.push({
          lineKey: targetLineKey,
          item: source.item,
          unitId: targetUnit.id,
          unitName: targetUnit.unitName,
          conversionFactor: targetUnit.conversionFactor,
          unitPrice: targetUnit.sellingPrice,
          quantity: fullTargetQty,
        })
      }

      return nextCart
    })
  }

  const handleUpdateQty = (lineKey: string, delta: number) => {
    setCheckoutError("")
    setCart((prev) =>
      prev
        .map((line) => {
          if (line.lineKey !== lineKey) return line
          const nextQty = line.quantity + delta
          if (SALES_STOCK_ENABLED && delta > 0 && line.item.stock !== null) {
            const otherBaseQty = prev
              .filter((l) => l.item.id === line.item.id && l.lineKey !== lineKey)
              .reduce((sum, l) => sum + l.quantity * l.conversionFactor, 0)
            if (otherBaseQty + nextQty * line.conversionFactor > line.item.stock) {
              toast.add({
                type: "warning",
                title: t.sales.barcodeOutOfStock,
                description: `${line.item.name} (${line.unitName})`,
              })
              return line
            }
          }
          return { ...line, quantity: nextQty }
        })
        .filter((line) => line.quantity > 0)
    )
  }

  const handleChangeLineUnit = (lineKey: string, nextUnitId: string) => {
    setCheckoutError("")
    setCart((prev) => {
      const target = prev.find((l) => l.lineKey === lineKey)
      if (!target) return prev
      const nextUnit = target.item.units?.find((u) => u.id === nextUnitId)
      if (!nextUnit) return prev

      const nextLineKey = makeLineKey(target.item.id, nextUnit.id)
      if (nextLineKey === lineKey) return prev

      // Validate total base stock after switching unit
      if (SALES_STOCK_ENABLED && target.item.stock !== null) {
        const otherBaseQty = prev
          .filter((l) => l.item.id === target.item.id && l.lineKey !== lineKey)
          .reduce((sum, l) => sum + l.quantity * l.conversionFactor, 0)
        if (
          otherBaseQty + target.quantity * nextUnit.conversionFactor >
          target.item.stock
        ) {
          toast.add({
            type: "warning",
            title: t.sales.barcodeOutOfStock,
            description: `${target.item.name} (${nextUnit.unitName})`,
          })
          return prev
        }
      }

      const existingSameUnit = prev.find((l) => l.lineKey === nextLineKey)
      if (existingSameUnit) {
        return prev
          .filter((l) => l.lineKey !== lineKey)
          .map((l) =>
            l.lineKey === nextLineKey
              ? { ...l, quantity: l.quantity + target.quantity }
              : l
          )
      }

      return prev.map((l) =>
        l.lineKey === lineKey
          ? {
            ...l,
            lineKey: nextLineKey,
            unitId: nextUnit.id,
            unitName: nextUnit.unitName,
            conversionFactor: nextUnit.conversionFactor,
            unitPrice: nextUnit.sellingPrice,
          }
          : l
      )
    })
  }

  const handleRemoveLine = (lineKey: string) => {
    setCheckoutError("")
    if (openDiscountLineKey === lineKey) {
      setOpenDiscountLineKey(null)
    }
    setCart((prev) => prev.filter((line) => line.lineKey !== lineKey))
  }

  const handleUpdateLineDiscount = (
    lineKey: string,
    discountType: LineDiscountType,
    discountValue: number
  ) => {
    setCheckoutError("")
    const safeVal = Number.isFinite(discountValue)
      ? Math.max(0, discountValue)
      : 0
    setCart((prev) =>
      prev.map((line) => {
        if (line.lineKey !== lineKey) return line
        const gross = line.unitPrice * line.quantity
        const clampedVal =
          discountType === "percent"
            ? Math.min(100, safeVal)
            : Math.min(gross, safeVal)
        return {
          ...line,
          discountType,
          discountValue: clampedVal,
        }
      })
    )
  }

  const handleClearCart = () => {
    setCart([])
    setActiveHeldSale(null)
    setOpenDiscountLineKey(null)
    setAmountReceivedUsd("")
    setAmountReceivedKhr("")
    setCustomerId("walk-in")
    setCheckoutError("")
  }

  const buildCartLinesPayload = React.useCallback(
    () =>
      cart.map((line) => {
        const discType = line.discountType ?? "percent"
        const discVal = Number((line.discountValue ?? 0).toFixed(2))
        return {
          itemId: line.item.id,
          ...(line.unitId ? { itemUnitId: line.unitId } : {}),
          quantity: line.quantity,
          ...(discVal > 0
            ? { discountType: discType, discountValue: discVal }
            : {}),
        }
      }),
    [cart]
  )

  const handlePauseCurrentSale = async (note: string) => {
    if (cart.length === 0 || isHoldingSale) return
    setIsHoldingSale(true)
    try {
      const created = await saleService.holdSale({
        customerId: customerId === "walk-in" ? null : customerId,
        note: note || null,
        discountPercent: 0,
        lines: buildCartLinesPayload(),
      })

      if (activeHeldSale && activeHeldSale.id !== created.id) {
        await saleService.deleteHeldSale(activeHeldSale.id).catch(() => {
          // Ignore if already removed
        })
      }

      handleClearCart()
      setPauseDialogOpen(false)
      await fetchHeldSales()
      toast.add({
        type: "success",
        title: t.sales.pauseSaleSuccess,
        description: `${created.holdCode}${created.note ? ` · ${created.note}` : ""}`,
      })
    } catch (error) {
      devLog.error("Error pausing sale:", error)
      toast.add({
        type: "error",
        title: t.sales.pauseSaleError,
        description: formatApiError(error, t.sales.pauseSaleError),
      })
    } finally {
      setIsHoldingSale(false)
    }
  }

  const executeResumeHeldSale = async (heldId: string) => {
    setResumingHeldId(heldId)
    try {
      const hydrated = await saleService.getHeldSaleById(heldId)
      const resumedCart: CartLine[] = hydrated.lines.map((line, idx) => {
        const mappedUnits: SaleItemUnit[] = (line.item.units ?? []).map((u) => ({
          id: u.id,
          unitName: u.unitName,
          conversionFactor: u.conversionFactor,
          barcode: u.barcode ?? null,
          costPrice: Number(u.costPrice) || 0,
          sellingPrice: Number(u.sellingPrice) || 0,
          isBaseUnit: u.isBaseUnit,
          isDefaultSale: u.isDefaultSale,
          isDefaultReceive: u.isDefaultReceive,
        }))

        const catalogItem: SaleCatalogItem = {
          id: line.item.id,
          name: line.item.name,
          upc: line.item.upc ?? "",
          category: line.item.categoryFullPath,
          baseUnit: line.item.baseUnit ?? "pcs",
          price: Number(line.item.sellingPrice) || 0,
          stock: line.item.quantity,
          lowStockThreshold: line.item.lowStockThreshold ?? 5,
          imageUrl: line.item.imageUrl ?? null,
          accent: ACCENTS[idx % ACCENTS.length],
          units: mappedUnits,
        }

        const unitId = line.itemUnitId ?? null
        return {
          lineKey: makeLineKey(catalogItem.id, unitId),
          item: catalogItem,
          unitId,
          unitName: line.unitName,
          conversionFactor: line.conversionFactor,
          unitPrice: line.unitPrice,
          quantity: line.quantity,
          discountType: line.discountType === "amount" ? "amount" : "percent",
          discountValue: line.discountValue ?? 0,
        }
      })

      if (hydrated.customerId) {
        const nextCustomerId = hydrated.customerId
        setCustomers((prev) => {
          if (prev.some((c) => c.id === nextCustomerId)) return prev
          return [
            {
              id: nextCustomerId,
              name: hydrated.customerName,
              phoneNumber: hydrated.customerPhone ?? "",
              address: "",
              debtBalance: hydrated.customerDebtBalance ?? 0,
            },
            ...prev,
          ]
        })
        setCustomerId(nextCustomerId)
      } else {
        setCustomerId("walk-in")
      }

      setCart(resumedCart)
      setActiveHeldSale({
        id: hydrated.id,
        holdCode: hydrated.holdCode,
        note: hydrated.note,
      })
      setOpenDiscountLineKey(null)
      setAmountReceivedUsd("")
      setAmountReceivedKhr("")
      setCheckoutError("")
      setPausedSheetOpen(false)
      setPendingResumeSale(null)

      toast.add({
        type: "success",
        title: t.sales.resumeSaleSuccess,
        description: `${hydrated.holdCode} · ${hydrated.customerName}`,
      })

      if (hydrated.warnings.length > 0) {
        toast.add({
          type: "warning",
          title: hydrated.holdCode,
          description: hydrated.warnings.join(" "),
        })
      }
    } catch (error) {
      devLog.error("Error resuming paused sale:", error)
      toast.add({
        type: "error",
        title: t.sales.requestError,
        description: formatApiError(error, t.sales.requestError),
      })
      await fetchHeldSales()
    } finally {
      setResumingHeldId(null)
    }
  }

  const handleRequestResumeHeldSale = (held: HeldSaleApiRecord) => {
    if (activeHeldSale?.id === held.id) {
      setPausedSheetOpen(false)
      return
    }
    if (cart.length > 0) {
      setPendingResumeSale(held)
      return
    }
    void executeResumeHeldSale(held.id)
  }

  const handleSwapAndResume = async () => {
    if (!pendingResumeSale || isHoldingSale || resumingHeldId) return
    const target = pendingResumeSale
    setIsHoldingSale(true)
    try {
      const created = await saleService.holdSale({
        customerId: customerId === "walk-in" ? null : customerId,
        note: activeHeldSale?.note ?? null,
        discountPercent: 0,
        lines: buildCartLinesPayload(),
      })
      if (activeHeldSale && activeHeldSale.id !== created.id) {
        await saleService.deleteHeldSale(activeHeldSale.id).catch(() => {})
      }
      await fetchHeldSales()
      await executeResumeHeldSale(target.id)
    } catch (error) {
      devLog.error("Error swapping paused sale:", error)
      toast.add({
        type: "error",
        title: t.sales.pauseSaleError,
        description: formatApiError(error, t.sales.pauseSaleError),
      })
    } finally {
      setIsHoldingSale(false)
    }
  }

  const handleReplaceAndResume = async () => {
    if (!pendingResumeSale || resumingHeldId) return
    await executeResumeHeldSale(pendingResumeSale.id)
  }

  const handleDiscardHeldSale = async (heldId: string) => {
    if (discardingHeldId) return
    setDiscardingHeldId(heldId)
    try {
      await saleService.deleteHeldSale(heldId)
      if (activeHeldSale?.id === heldId) {
        setActiveHeldSale(null)
      }
      setHeldSales((prev) => prev.filter((item) => item.id !== heldId))
      toast.add({
        type: "success",
        title: t.sales.discardPausedSuccess,
      })
    } catch (error) {
      devLog.error("Error discarding paused sale:", error)
      toast.add({
        type: "error",
        title: t.sales.requestError,
        description: formatApiError(error, t.sales.requestError),
      })
    } finally {
      setDiscardingHeldId(null)
    }
  }

  const handleCompleteSale = async () => {
    if (!canConfirmSale || isSubmitting) return

    const paidAmount = hasCustomPaid ? effectivePaid : grandTotal

    setCheckoutError("")
    setIsSubmitting(true)

    try {
      const response = await saleService.createSale({
        customerId: customerId === "walk-in" ? null : customerId,
        heldSaleId: activeHeldSale?.id ?? null,
        paymentMethod: "cash",
        discountPercent: 0,
        paid: paidAmount,
        lines: buildCartLinesPayload(),
      })

      const receipt = mapSaleResponseToReceipt(
        response,
        cart,
        selectedCustomer,
        khrRate,
        sellerName || undefined,
      )
      setCompletedSale(receipt)
      setActiveHeldSale(null)
      setConfirmSaleOpen(false)
      setAmountReceivedUsd("")
      setAmountReceivedKhr("")
      setReceiptOpen(true)
      setRefreshKey((prev) => prev + 1)
    } catch (error) {
      devLog.error("Error completing sale:", error)
      const message = formatApiError(error, t.sales.checkoutError)
      setCheckoutError(message)
      setConfirmSaleOpen(false)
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

  const handleQuickCreateCustomer = async (values: CustomerFormValues) => {
    const created = await customerService.createCustomer(values)
    const mapped = mapCustomerOption(created)
    setCustomers((prev) => [
      mapped,
      ...prev.filter((c) => c.id !== mapped.id),
    ])
    setCustomerId(mapped.id)
    toast.add({
      type: "success",
      title: t.customers.createTitle,
      description: mapped.name,
    })
  }

  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[1fr_400px]">
      {/* Left: Product Catalog */}
      <div className="flex min-w-0 flex-col gap-4 xl:min-h-[calc(100svh-6.5rem)]">
        <div className="sticky top-14 z-10 -mx-1 -mt-4 bg-background/85 px-1 pt-4 pb-1 backdrop-blur-md lg:-mt-6 lg:pt-6">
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

            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                {canScrollCategoriesLeft && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-card via-card/90 to-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => handleScrollCategories("left")}
                      aria-label="Scroll categories left"
                      className="absolute top-1/2 left-0 z-20 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border bg-card/95 text-foreground shadow-xs transition-colors hover:bg-muted"
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                  </>
                )}

                <div
                  ref={categoryScrollRef}
                  onScroll={updateCategoryScrollState}
                  className="flex items-center gap-1.5 overflow-x-auto py-0.5 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory("all")
                      setCurrentPage(1)
                    }}
                    className={`h-7 shrink-0 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors ${selectedCategory === "all"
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
                      className={`h-7 shrink-0 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors ${selectedCategory === category
                        ? "bg-blue-600 text-white shadow-2xs"
                        : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>

                {canScrollCategoriesRight && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-card via-card/90 to-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => handleScrollCategories("right")}
                      aria-label="Scroll categories right"
                      className="absolute top-1/2 right-0 z-20 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border bg-card/95 text-foreground shadow-xs transition-colors hover:bg-muted"
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </>
                )}
              </div>

              {SALES_STOCK_ENABLED && (
                <button
                  type="button"
                  onClick={() => {
                    setInStockOnly((prev) => !prev)
                    setCurrentPage(1)
                  }}
                  aria-pressed={inStockOnly}
                  className={`h-7 shrink-0 rounded-full border px-3 text-xs font-medium whitespace-nowrap transition-colors ${inStockOnly
                    ? "border-emerald-600/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                >
                  {t.sales.inStockOnly}
                </button>
              )}
            </div>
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
            className={`grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 lg:grid-cols-4 ${isCatalogLoading ? "opacity-60" : "opacity-100"
              }`}
          >
            {filteredProducts.map((item) => {
              const inCartQty = cartQtyMap.get(item.id) ?? 0
              const inCartBaseQty = cartBaseQtyMap.get(item.id) ?? 0
              const isOutOfStock = SALES_STOCK_ENABLED && item.stock === 0
              const resolvedImageUrl = resolveImageUrl(item.imageUrl)
              const sortedUnits =
                item.units && item.units.length > 1
                  ? [...item.units].sort(
                      (a, b) => a.conversionFactor - b.conversionFactor
                    )
                  : []

              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={isOutOfStock ? -1 : 0}
                  aria-disabled={isOutOfStock}
                  onClick={() => {
                    if (!isOutOfStock) handleAddToCart(item)
                  }}
                  onKeyDown={(e) => {
                    if (
                      !isOutOfStock &&
                      (e.key === "Enter" || e.key === " ")
                    ) {
                      e.preventDefault()
                      handleAddToCart(item)
                    }
                  }}
                  className={`group relative flex flex-col overflow-hidden rounded-xl border bg-card text-left shadow-2xs transition-all duration-150 ${isOutOfStock
                    ? "cursor-not-allowed opacity-55"
                    : inCartQty > 0
                      ? "cursor-pointer border-blue-600 ring-2 ring-blue-600/20 hover:shadow-sm"
                      : "cursor-pointer hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-sm"
                    }`}
                >
                  {inCartQty > 0 && (
                    <Badge className="pointer-events-none absolute top-2 right-2 z-[1] h-6 min-w-6 justify-center rounded-full bg-blue-600 px-1.5 text-[11px] font-semibold text-white shadow-sm ring-2 ring-background tabular-nums">
                      {inCartQty}
                    </Badge>
                  )}

                  {/* Product Image Area */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden border-b bg-muted/30">
                    {resolvedImageUrl ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setPreviewItem(item)
                        }}
                        onKeyDown={(e) => {
                          e.stopPropagation()
                        }}
                        aria-label={`Preview ${item.name}`}
                        title={item.name}
                        className="group/img relative block size-full cursor-zoom-in overflow-hidden focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none focus-visible:ring-inset"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolvedImageUrl}
                          alt={item.name}
                          loading="lazy"
                          className="size-full object-cover transition-transform duration-200 group-hover/img:scale-105"
                        />
                        <span className="pointer-events-none absolute right-2 bottom-2 flex size-7 items-center justify-center rounded-full bg-black/55 text-white opacity-0 shadow-xs backdrop-blur-xs transition-opacity duration-150 group-hover/img:opacity-100 group-focus-visible/img:opacity-100">
                          <ZoomIn className="size-3.5" />
                        </span>
                      </button>
                    ) : (
                      <div
                        className={`flex size-full items-center justify-center ${ACCENT_BOX[item.accent]} ring-0`}
                      >
                        <Package className="size-10 opacity-75" />
                      </div>
                    )}
                  </div>

                  {/* Product Details */}
                  <div className="flex flex-1 flex-col justify-between p-3">
                    <div className="space-y-1">
                      <p className="line-clamp-2 text-sm leading-snug font-semibold text-foreground group-hover:text-blue-600">
                        {item.name}
                      </p>
                      <div className="flex flex-wrap items-center gap-1">
                        <p className="truncate text-[11px] text-muted-foreground">
                          {item.category}
                        </p>
                        {sortedUnits.length > 1 && (
                          <Badge
                            variant="outline"
                            className="h-4 rounded px-1 text-[9px] font-medium text-blue-600 dark:text-blue-400"
                          >
                            {sortedUnits.length} {t.sales.unitsAvailable}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 space-y-2 border-t pt-2">
                      <div className="flex items-end justify-between gap-2">
                        <div className="tabular-nums">
                          <p className="text-sm font-bold text-blue-600">
                            {isKhr
                              ? formatKhr(item.price, khrRate)
                              : formatUsd(item.price)}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {isKhr
                              ? formatUsd(item.price)
                              : formatKhr(item.price, khrRate)}
                          </p>
                        </div>

                        {SALES_STOCK_ENABLED && (isOutOfStock ? (
                          <Badge
                            variant="secondary"
                            className="h-5 rounded-full bg-rose-500/10 px-1.5 text-[10px] text-rose-700 dark:text-rose-300"
                          >
                            {t.sales.outOfStock}
                          </Badge>
                        ) : item.stock !== null ? (
                          (() => {
                            const stockBreakdown = formatStockBreakdown(
                              item.stock,
                              item.units,
                              item.baseUnit
                            )
                            const isLowStock =
                              item.stock <= (item.lowStockThreshold ?? 5)
                            if (isLowStock) {
                              return (
                                <Badge
                                  variant="secondary"
                                  title={`${stockBreakdown.baseFormatted} · ${t.sales.lowStock}`}
                                  className="h-5 rounded-full bg-amber-500/15 px-1.5 text-[10px] font-medium text-amber-700 tabular-nums dark:text-amber-300"
                                >
                                  {stockBreakdown.hasPackagingBreakdown
                                    ? stockBreakdown.formatted
                                    : `${item.stock} ${t.sales.lowStock}`}
                                </Badge>
                              )
                            }
                            if (stockBreakdown.hasPackagingBreakdown) {
                              return (
                                <div
                                  className="text-right tabular-nums"
                                  title={stockBreakdown.baseFormatted}
                                >
                                  <p className="text-[11px] font-medium text-muted-foreground">
                                    {stockBreakdown.formatted}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground/75">
                                    {stockBreakdown.baseFormatted}
                                  </p>
                                </div>
                              )
                            }
                            return (
                              <span className="text-[11px] text-muted-foreground tabular-nums">
                                {item.stock} {t.sales.inStock}
                              </span>
                            )
                          })()
                        ) : null)}
                      </div>

                      {sortedUnits.length > 1 && !isOutOfStock && (
                        <div
                          className="flex flex-wrap gap-1 pt-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {sortedUnits.map((unit) => {
                            const unitKey = makeLineKey(item.id, unit.id)
                            const unitInCart = cartLineQtyMap.get(unitKey) ?? 0
                            const canAffordStock =
                              !SALES_STOCK_ENABLED ||
                              item.stock === null ||
                              inCartBaseQty + unit.conversionFactor <= item.stock
                            return (
                              <button
                                key={unit.id}
                                type="button"
                                disabled={!canAffordStock}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleAddToCart(item, unit)
                                }}
                                title={`Add 1 ${unit.unitName}${
                                  unit.conversionFactor > 1
                                    ? ` (×${unit.conversionFactor})`
                                    : ""
                                } — ${formatPrice(unit.sellingPrice)}`}
                                className={`inline-flex h-6 items-center gap-1 rounded-md border px-1.5 text-[10px] font-medium tabular-nums transition-colors disabled:pointer-events-none disabled:opacity-40 ${
                                  unitInCart > 0
                                    ? "border-blue-600/50 bg-blue-600/10 text-blue-700 hover:bg-blue-600/20 dark:text-blue-300"
                                    : "bg-muted/50 text-foreground hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-blue-600"
                                }`}
                              >
                                <Plus className="size-2.5 shrink-0" />
                                <span className="max-w-[70px] truncate">
                                  {unit.unitName}
                                </span>
                                {unit.conversionFactor > 1 && (
                                  <span className="text-[9px] text-muted-foreground">
                                    ×{unit.conversionFactor}
                                  </span>
                                )}
                                <span className="font-semibold text-blue-600 dark:text-blue-400">
                                  {formatPrice(unit.sellingPrice)}
                                </span>
                                {unitInCart > 0 && (
                                  <span className="rounded bg-blue-600 px-1 text-[9px] font-bold text-white">
                                    {unitInCart}
                                  </span>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Catalog Pagination */}
        {catalogTotal > 0 && (
          <div className="sticky bottom-0 z-10 -mx-1 mt-auto -mb-4 bg-background/85 px-1 pt-2 pb-4 backdrop-blur-md lg:-mb-6 lg:pb-6">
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
                    onClick={() =>
                      setCurrentPage((prev) => Math.max(1, prev - 1))
                    }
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
                        className={`flex h-8 min-w-8 items-center justify-center px-2.5 text-xs font-medium tabular-nums transition-colors ${safePage === token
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
          </div>
        )}
      </div>

      {/* Right: Cart & Checkout Panel */}
      <Card className="gap-0 overflow-hidden py-0 shadow-xs xl:sticky xl:top-20 xl:h-[calc(100svh-6.5rem)]">
        <CardHeader className="flex shrink-0 flex-col gap-2.5 border-b px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
                <ShoppingCart className="size-4" />
              </div>
              <CardTitle className="truncate text-sm font-semibold">
                {t.sales.cartTitle}
              </CardTitle>
            </div>
            <Badge
              variant="secondary"
              className="shrink-0 rounded-full text-xs whitespace-nowrap tabular-nums"
            >
              {totalItemsCount} {t.sales.itemsCount}
            </Badge>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label={t.sales.currency}
              className="inline-flex shrink-0 items-center rounded-lg border bg-muted/60 p-0.5"
            >
              <button
                type="button"
                onClick={() => handleCurrencyChange("usd")}
                aria-pressed={!isKhr}
                className={`h-6 rounded-md px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${!isKhr
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                $ USD
              </button>
              <button
                type="button"
                onClick={() => handleCurrencyChange("khr")}
                aria-pressed={isKhr}
                className={`h-6 rounded-md px-2.5 text-[11px] font-semibold whitespace-nowrap transition-colors ${isKhr
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "text-muted-foreground hover:text-foreground"
                  }`}
              >
                ៛ KHR
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void fetchHeldSales()
                setPausedSheetOpen(true)
              }}
              title={`${t.sales.pausedSalesTitle} (F9)`}
              className={`h-7 shrink-0 gap-1.5 rounded-lg px-2.5 text-[11px] font-medium whitespace-nowrap ${
                heldSales.length > 0
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
                  : "text-muted-foreground"
              }`}
            >
              <PauseCircle className="size-3.5 shrink-0" />
              <span>{t.sales.pausedSales}</span>
              {heldSales.length > 0 && (
                <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] leading-none font-bold text-white tabular-nums">
                  {heldSales.length}
                </span>
              )}
            </Button>
          </div>
        </CardHeader>

        {/* Customer Selector */}
        <div className="shrink-0 border-b bg-muted/25 px-4 py-3">
          <div className="flex items-center gap-2">
            <User className="size-4 shrink-0 text-muted-foreground" />
            <Select
              value={customerId}
              onValueChange={(value) => {
                if (value) setCustomerId(value)
              }}
            >
              <SelectTrigger className="h-8 min-w-0 flex-1 bg-background text-xs">
                <SelectValue>{selectedCustomer.name}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="walk-in">
                  {t.sales.walkInCustomer}
                </SelectItem>
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>
                    {customer.name}
                    {customer.phoneNumber ? ` · ${customer.phoneNumber}` : ""}
                    {customer.debtBalance > 0
                      ? ` · ជំពាក់ ${formatPrice(customer.debtBalance)}`
                      : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setCreateCustomerOpen(true)}
              title={t.customers.createTitle}
              aria-label={t.customers.createTitle}
              className="size-8 shrink-0 bg-background text-blue-600 hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-blue-700"
            >
              <UserPlus className="size-4" />
            </Button>
          </div>
          {isRegisteredCustomer && oldDebt > 0 && (
            <div className="mt-2 flex items-center justify-between rounded-md border border-rose-500/25 bg-rose-500/10 px-2.5 py-1.5 text-xs">
              <span className="font-medium text-rose-700 dark:text-rose-300">
                ជំពាក់ចាស់ (Old Debt)
              </span>
              <span className="font-bold text-rose-700 tabular-nums dark:text-rose-300">
                {formatPrice(oldDebt)}
              </span>
            </div>
          )}
          {activeHeldSale && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs">
              <div className="flex min-w-0 items-center gap-1.5 text-amber-800 dark:text-amber-300">
                <PauseCircle className="size-3.5 shrink-0" />
                <span className="font-mono font-semibold">
                  {activeHeldSale.holdCode}
                </span>
                {activeHeldSale.note && (
                  <span className="truncate text-amber-700/90 dark:text-amber-200/90">
                    · {activeHeldSale.note}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveHeldSale(null)}
                aria-label="Unlink paused sale"
                className="rounded p-0.5 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Cart Lines */}
        <ScrollArea className="h-[260px] min-h-0 flex-1 overflow-hidden xl:h-auto">
          {cart.length === 0 ? (
            <div className="flex h-full min-h-[250px] flex-col items-center justify-center gap-2 px-6 text-center">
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
              {cart.map((line) => {
                const availableUnits = line.item.units ?? []
                const hasMultipleUnits = availableUnits.length > 1
                const lineImageUrl = resolveImageUrl(line.item.imageUrl)
                const linePricing = computeCartLinePricing(line)
                const lineKhrPricing = computeCartLineKhrPricing(line, khrRate)
                const hasLineDiscount = linePricing.discountAmount > 0
                const lineDiscType: LineDiscountType =
                  line.discountType === "amount" ? "amount" : "percent"
                const lineDiscVal = line.discountValue ?? 0
                const isDiscountOpen = openDiscountLineKey === line.lineKey
                const displayDiscountInputValue =
                  lineDiscVal <= 0
                    ? ""
                    : lineDiscType === "percent"
                      ? String(Number(lineDiscVal.toFixed(2)))
                      : isKhr
                        ? String(toKhrAmount(lineDiscVal, khrRate))
                        : String(Number(lineDiscVal.toFixed(2)))
                return (
                  <div
                    key={line.lineKey}
                    className="flex flex-col gap-2 py-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {lineImageUrl ? (
                        <button
                          type="button"
                          onClick={() => setPreviewItem(line.item)}
                          aria-label={`Preview ${line.item.name}`}
                          title={line.item.name}
                          className="group/thumb relative size-10 shrink-0 cursor-zoom-in overflow-hidden rounded-lg border bg-muted/30 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={lineImageUrl}
                            alt={line.item.name}
                            loading="lazy"
                            className="size-full object-cover transition-transform duration-150 group-hover/thumb:scale-105"
                          />
                          <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35 text-white opacity-0 transition-opacity duration-150 group-hover/thumb:opacity-100">
                            <ZoomIn className="size-3.5" />
                          </span>
                        </button>
                      ) : (
                        <div
                          className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${ACCENT_BOX[line.item.accent]}`}
                        >
                          <Package className="size-4 opacity-80" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {line.item.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {formatPrice(line.unitPrice)} / {line.unitName}
                            {line.conversionFactor > 1
                              ? ` (×${line.conversionFactor})`
                              : ""}
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenDiscountLineKey(
                                isDiscountOpen ? null : line.lineKey
                              )
                            }
                            aria-expanded={isDiscountOpen}
                            className={`inline-flex h-4.5 items-center gap-0.5 rounded px-1.5 text-[10px] font-medium tabular-nums transition-colors ${hasLineDiscount
                              ? "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300"
                              : isDiscountOpen
                                ? "bg-blue-600/10 text-blue-600"
                                : "bg-muted text-muted-foreground hover:bg-muted/80 hover:text-foreground"
                              }`}
                          >
                            <Tag className="size-2.5" />
                            <span>
                              {hasLineDiscount
                                ? lineDiscType === "percent"
                                  ? `-${Number(lineDiscVal.toFixed(2))}%`
                                  : `-${isKhr ? formatKhrAmount(lineKhrPricing.discountAmountKhr) : formatUsd(linePricing.discountAmount)}`
                                : t.sales.discount}
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(line.lineKey, -1)}
                          className="flex size-6 items-center justify-center rounded-md border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="size-3" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={line.quantity}
                          aria-label={`Quantity for ${line.item.name}`}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) => {
                            const raw = e.target.value
                            if (raw === "") return
                            const parsed = Number.parseInt(raw, 10)
                            if (Number.isFinite(parsed) && parsed >= 1) {
                              handleSetQty(line.lineKey, parsed)
                            }
                          }}
                          className="h-6 w-10 rounded-md border bg-background px-1 text-center text-xs font-semibold tabular-nums focus:border-blue-600 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateQty(line.lineKey, 1)}
                          className="flex size-6 items-center justify-center rounded-md border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          aria-label="Increase quantity"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="min-w-16 shrink-0 text-right tabular-nums">
                          {hasLineDiscount && (
                            <p className="text-[10px] text-muted-foreground line-through">
                              {isKhr
                                ? formatKhrAmount(lineKhrPricing.grossTotalKhr)
                                : formatUsd(linePricing.grossTotal)}
                            </p>
                          )}
                          <span className="text-sm font-semibold text-foreground">
                            {isKhr
                              ? formatKhrAmount(lineKhrPricing.netTotalKhr)
                              : formatUsd(linePricing.netTotal)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(line.lineKey)}
                          className="rounded-md p-1 text-red-500 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:text-red-400 dark:hover:text-red-300"
                          aria-label={`Remove ${line.item.name}`}
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    </div>

                    {isDiscountOpen && (
                      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-muted/40 p-2">
                        <div className="flex items-center rounded-md border bg-background p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateLineDiscount(
                                line.lineKey,
                                "percent",
                                0
                              )
                            }
                            className={`h-5 rounded px-1.5 text-[10px] font-semibold transition-colors ${lineDiscType === "percent"
                              ? "bg-blue-600 text-white"
                              : "text-muted-foreground hover:text-foreground"
                              }`}
                          >
                            %
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateLineDiscount(
                                line.lineKey,
                                "amount",
                                0
                              )
                            }
                            className={`h-5 rounded px-1.5 text-[10px] font-semibold transition-colors ${lineDiscType === "amount"
                              ? "bg-blue-600 text-white"
                              : "text-muted-foreground hover:text-foreground"
                              }`}
                          >
                            {isKhr ? "៛" : "$"}
                          </button>
                        </div>

                        <Input
                          type="number"
                          min="0"
                          max={
                            lineDiscType === "percent"
                              ? 100
                              : isKhr
                                ? lineKhrPricing.grossTotalKhr
                                : Number(linePricing.grossTotal.toFixed(2))
                          }
                          step={
                            lineDiscType === "percent"
                              ? "1"
                              : isKhr
                                ? "100"
                                : "0.01"
                          }
                          placeholder={
                            lineDiscType === "percent"
                              ? "0%"
                              : isKhr
                                ? "0 ៛"
                                : "0.00"
                          }
                          value={displayDiscountInputValue}
                          onChange={(e) => {
                            const raw = e.target.value
                            if (raw.trim() === "") {
                              handleUpdateLineDiscount(
                                line.lineKey,
                                lineDiscType,
                                0
                              )
                              return
                            }
                            const parsed = Number.parseFloat(raw)
                            if (Number.isNaN(parsed)) return
                            const usdValue =
                              lineDiscType === "amount" && isKhr
                                ? Number((parsed / khrRate).toFixed(4))
                                : parsed
                            handleUpdateLineDiscount(
                              line.lineKey,
                              lineDiscType,
                              usdValue
                            )
                          }}
                          className="h-6 w-20 bg-background px-2 text-right text-xs font-medium tabular-nums"
                        />

                        {lineDiscType === "percent" && (
                          <div className="flex items-center gap-1">
                            {[5, 10, 15].map((pct) => (
                              <button
                                key={pct}
                                type="button"
                                onClick={() =>
                                  handleUpdateLineDiscount(
                                    line.lineKey,
                                    "percent",
                                    pct
                                  )
                                }
                                className={`h-6 rounded border px-1.5 text-[10px] font-medium tabular-nums transition-colors ${lineDiscVal === pct
                                  ? "border-blue-600 bg-blue-600 text-white"
                                  : "bg-background text-muted-foreground hover:bg-muted"
                                  }`}
                              >
                                {pct}%
                              </button>
                            ))}
                          </div>
                        )}

                        {hasLineDiscount && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateLineDiscount(
                                line.lineKey,
                                lineDiscType,
                                0
                              )
                            }
                            className="ml-auto flex size-6 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            aria-label="Clear item discount"
                          >
                            <X className="size-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {hasMultipleUnits && line.unitId && (() => {
                      const sortedUnits = [...availableUnits].sort(
                        (a, b) => a.conversionFactor - b.conversionFactor
                      )
                      const totalLineBase =
                        line.quantity * line.conversionFactor
                      // Find the best larger unit this line qualifies for
                      const upgradeCandidate = [...sortedUnits]
                        .reverse()
                        .find(
                          (u) =>
                            u.conversionFactor > line.conversionFactor &&
                            totalLineBase >= u.conversionFactor
                        )
                      const upgradeFullQty = upgradeCandidate
                        ? Math.floor(
                            totalLineBase / upgradeCandidate.conversionFactor
                          )
                        : 0
                      const upgradeRemQty = upgradeCandidate
                        ? Math.floor(
                            (totalLineBase % upgradeCandidate.conversionFactor) /
                              line.conversionFactor
                          )
                        : 0
                      const upgradeSavings = upgradeCandidate
                        ? Number(
                            (
                              line.quantity * line.unitPrice -
                              (upgradeFullQty * upgradeCandidate.sellingPrice +
                                upgradeRemQty * line.unitPrice)
                            ).toFixed(2)
                          )
                        : 0

                      return (
                        <div className="space-y-1.5">
                          {sortedUnits.length <= 3 ? (
                            <div className="flex flex-wrap items-center gap-1">
                              {sortedUnits.map((unit) => {
                                const isActive = unit.id === line.unitId
                                const otherKey = makeLineKey(
                                  line.item.id,
                                  unit.id
                                )
                                const alreadyInCart =
                                  !isActive && cartLineQtyMap.has(otherKey)
                                return (
                                  <div
                                    key={unit.id}
                                    className="inline-flex items-center overflow-hidden rounded-md border bg-background"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (!isActive) {
                                          handleChangeLineUnit(
                                            line.lineKey,
                                            unit.id
                                          )
                                        }
                                      }}
                                      className={`h-6 px-2 text-[11px] font-medium tabular-nums transition-colors ${
                                        isActive
                                          ? "bg-blue-600 text-white"
                                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                                      }`}
                                    >
                                      {unit.unitName}
                                      {unit.conversionFactor > 1
                                        ? ` ×${unit.conversionFactor}`
                                        : ""}{" "}
                                      · {formatPrice(unit.sellingPrice)}
                                    </button>
                                    {!isActive && !alreadyInCart && (
                                      <button
                                        type="button"
                                        title={`Also add ${unit.unitName} as a separate line`}
                                        onClick={() =>
                                          handleAddToCart(line.item, unit)
                                        }
                                        className="flex h-6 items-center border-l bg-muted/40 px-1.5 text-muted-foreground transition-colors hover:bg-blue-500/10 hover:text-blue-600"
                                      >
                                        <Plus className="size-2.5" />
                                      </button>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-muted-foreground">
                                {t.sales.unit}:
                              </span>
                              <Select
                                value={line.unitId}
                                onValueChange={(value) => {
                                  if (value)
                                    handleChangeLineUnit(line.lineKey, value)
                                }}
                              >
                                <SelectTrigger className="h-7 w-full bg-muted/40 text-xs">
                                  <SelectValue>
                                    {line.unitName}
                                    {line.conversionFactor > 1
                                      ? ` (×${line.conversionFactor})`
                                      : ""}{" "}
                                    · {formatPrice(line.unitPrice)}
                                  </SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {sortedUnits.map((unit) => (
                                    <SelectItem key={unit.id} value={unit.id}>
                                      {unit.unitName}
                                      {unit.conversionFactor > 1
                                        ? ` (×${unit.conversionFactor})`
                                        : ""}{" "}
                                      · {formatPrice(unit.sellingPrice)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          )}

                          {upgradeCandidate && upgradeFullQty > 0 && (
                            <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px]">
                              <span className="truncate text-emerald-800 tabular-nums dark:text-emerald-300">
                                = {upgradeFullQty} {upgradeCandidate.unitName}
                                {upgradeRemQty > 0
                                  ? ` + ${upgradeRemQty} ${line.unitName}`
                                  : ""}
                                {upgradeSavings > 0
                                  ? ` (save ${formatPrice(upgradeSavings)})`
                                  : ""}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleConvertToLargerUnit(
                                    line.lineKey,
                                    upgradeCandidate
                                  )
                                }
                                className="shrink-0 rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-700"
                              >
                                Convert
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })()}
                  </div>
                )
              })}
            </div>
          )}
        </ScrollArea>

        {/* Summary */}
        <div className="mt-auto shrink-0 space-y-3.5 border-t bg-muted/20 p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-semibold text-foreground">
              {t.sales.total}
            </span>
            <div className="text-right tabular-nums">
              <p className="text-xl font-bold text-blue-600">
                {isKhr
                  ? formatKhrAmount(grandTotalKhr)
                  : formatUsd(grandTotal)}
              </p>
              <p className="text-xs font-medium text-muted-foreground">
                {isKhr
                  ? formatUsd(grandTotal)
                  : formatKhrAmount(grandTotalKhr)}
              </p>
            </div>
          </div>

          {isRegisteredCustomer && oldDebt > 0 && (
            <div className="space-y-1 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-2 text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span>ជំពាក់ចាស់ (Old Debt)</span>
                <span className="font-medium text-foreground tabular-nums">
                  {formatPrice(oldDebt)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-amber-800 dark:text-amber-300">
                <span>ជំពាក់សរុប (Total Debt)</span>
                <span className="tabular-nums">
                  {formatPrice(totalWithDebt)}
                </span>
              </div>
            </div>
          )}

          {checkoutError && (
            <p role="alert" className="text-xs text-destructive">
              {checkoutError}
            </p>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-[auto_auto_1fr] gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={handleClearCart}
              disabled={cart.length === 0 || isSubmitting || isHoldingSale}
              className="h-10 px-3"
            >
              {t.sales.clearCart}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPauseDialogOpen(true)}
              disabled={cart.length === 0 || isSubmitting || isHoldingSale}
              title={`${t.sales.pauseSaleTitle} (F8)`}
              className="h-10 gap-1.5 border-amber-500/40 px-3 text-amber-700 hover:bg-amber-500/10 hover:text-amber-800 dark:text-amber-300"
            >
              <PauseCircle className="size-4" />
              <span>{t.sales.pauseSale}</span>
            </Button>
            <Button
              type="button"
              onClick={() => {
                setAmountReceivedUsd("")
                setAmountReceivedKhr("")
                setConfirmSaleOpen(true)
              }}
              disabled={!canCheckout || isSubmitting || isHoldingSale}
              className="h-10 gap-1.5 bg-blue-600 text-white shadow-xs hover:bg-blue-700"
            >
              <Receipt className="size-4" />
              <span>{t.sales.completeSale}</span>
            </Button>
          </div>
        </div>
      </Card>

      <AlertDialog
        open={confirmSaleOpen}
        onOpenChange={(nextOpen) => {
          if (!isSubmitting) setConfirmSaleOpen(nextOpen)
        }}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.sales.confirmSaleTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {t.sales.confirmSaleDesc}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-3">
            <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t.sales.customerLabel}
                </span>
                <span className="font-medium text-foreground">
                  {selectedCustomer.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t.sales.cartTitle}
                </span>
                <span className="font-medium text-foreground tabular-nums">
                  {totalItemsCount} {t.sales.itemsCount}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-t pt-2">
                <span className="text-sm font-semibold text-foreground">
                  {t.sales.total}
                </span>
                <div className="text-right tabular-nums">
                  <p className="text-base font-bold text-blue-600">
                    {isKhr
                      ? formatKhrAmount(grandTotalKhr)
                      : formatUsd(grandTotal)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {isKhr
                      ? formatUsd(grandTotal)
                      : formatKhrAmount(grandTotalKhr)}
                  </p>
                </div>
              </div>
            </div>

            {/* Cash Received from Customer */}
            <div className="space-y-2 rounded-lg border bg-background p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {isRegisteredCustomer
                    ? `${t.sales.amountReceived} / ប្រាក់សង`
                    : t.sales.amountReceived}
                </span>
                {hasCustomPaid && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmountReceivedUsd("")
                      setAmountReceivedKhr("")
                    }}
                    className="text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    {t.sales.clearCart}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    $
                  </span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    autoFocus={!isKhr}
                    placeholder={
                      !isKhr && !hasKhrInput ? grandTotal.toFixed(2) : "0.00"
                    }
                    value={amountReceivedUsd}
                    onChange={(e) => setAmountReceivedUsd(e.target.value)}
                    aria-label={`${t.sales.amountReceived} (USD)`}
                    className="h-9 pr-2.5 pl-6 text-right text-sm font-semibold tabular-nums"
                  />
                </div>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs font-semibold text-muted-foreground">
                    ៛
                  </span>
                  <Input
                    type="number"
                    step="100"
                    min="0"
                    autoFocus={isKhr}
                    placeholder={
                      isKhr && !hasUsdInput ? String(grandTotalKhr) : "0"
                    }
                    value={amountReceivedKhr}
                    onChange={(e) => setAmountReceivedKhr(e.target.value)}
                    aria-label={`${t.sales.amountReceived} (KHR)`}
                    className="h-9 pr-2.5 pl-6 text-right text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {isRegisteredCustomer && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmountReceivedUsd("0")
                      setAmountReceivedKhr("")
                    }}
                    className="h-6 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 text-[11px] font-medium text-rose-700 transition-colors hover:bg-rose-500/20 dark:text-rose-300"
                  >
                    {isKhr ? "Credit (0 ៛)" : "Credit ($0)"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (isKhr) {
                      setAmountReceivedUsd("")
                      setAmountReceivedKhr(String(grandTotalKhr))
                    } else {
                      setAmountReceivedUsd(grandTotal.toFixed(2))
                      setAmountReceivedKhr("")
                    }
                  }}
                  className="h-6 rounded-md border bg-muted/60 px-2 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
                >
                  {t.sales.exact}
                </button>
                {isRegisteredCustomer && oldDebt > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (isKhr) {
                        setAmountReceivedUsd("")
                        setAmountReceivedKhr(String(totalWithDebtKhr))
                      } else {
                        setAmountReceivedUsd(totalWithDebt.toFixed(2))
                        setAmountReceivedKhr("")
                      }
                    }}
                    className="h-6 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 text-[11px] font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
                  >
                    Pay All ({formatPrice(totalWithDebt)})
                  </button>
                )}
                {(isKhr
                  ? QUICK_CASH_AMOUNTS_KHR.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setAmountReceivedKhr(String(amt))}
                        className="h-6 rounded-md border bg-muted/60 px-2 text-[11px] font-medium text-foreground tabular-nums transition-colors hover:bg-muted"
                      >
                        {amt.toLocaleString()} ៛
                      </button>
                    ))
                  : QUICK_CASH_AMOUNTS.map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setAmountReceivedUsd(String(amt))}
                        className="h-6 rounded-md border bg-muted/60 px-2 text-[11px] font-medium text-foreground tabular-nums transition-colors hover:bg-muted"
                      >
                        ${amt}
                      </button>
                    )))}
              </div>

              {isMixedPayment && (
                <div className="flex items-center justify-between border-t pt-1.5 text-xs">
                  <span className="text-muted-foreground">
                    {t.sales.totalReceived}
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {isKhr
                      ? `${formatKhrAmount(effectivePaidKhr)} · ${formatUsd(effectivePaid)}`
                      : `${formatUsd(effectivePaid)} · ${formatKhrAmount(effectivePaidKhr)}`}
                  </span>
                </div>
              )}

              {hasCustomPaid && shortfallUsd > 0 && (
                <div className="space-y-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-amber-800 dark:text-amber-300">
                      {t.sales.stillOwed}
                    </span>
                    <span className="font-semibold text-amber-800 tabular-nums dark:text-amber-300">
                      {formatUsd(shortfallUsd)} ·{" "}
                      {formatKhrAmount(shortfallKhr)}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {shortfallKhr > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAmountReceivedKhr(
                            String(Math.round(safeReceivedKhr) + shortfallKhr)
                          )
                        }
                        className="h-5.5 rounded border border-blue-600/30 bg-blue-600/10 px-2 text-[11px] font-medium text-blue-700 tabular-nums transition-colors hover:bg-blue-600/20 dark:text-blue-300"
                      >
                        + {formatKhrAmount(shortfallKhr)}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setAmountReceivedUsd(
                          (safeReceivedUsd + shortfallUsd).toFixed(2)
                        )
                      }
                      className="h-5.5 rounded border border-blue-600/30 bg-blue-600/10 px-2 text-[11px] font-medium text-blue-700 tabular-nums transition-colors hover:bg-blue-600/20 dark:text-blue-300"
                    >
                      + {formatUsd(shortfallUsd)}
                    </button>
                  </div>
                </div>
              )}

              {isRegisteredCustomer &&
                (isKhr ? remainingDebtDueKhr > 0 : remainingDebtDue > 0) && (
                  <div className="flex items-center justify-between border-t pt-1.5 text-xs">
                    <span className="font-medium text-rose-600 dark:text-rose-400">
                      ប្រាក់នៅខ្វះ (Remaining Debt)
                    </span>
                    <span className="font-bold text-rose-600 tabular-nums dark:text-rose-400">
                      {isKhr
                        ? `${formatKhrAmount(remainingDebtDueKhr)} · ${formatUsd(remainingDebtDue)}`
                        : formatUsd(remainingDebtDue)}
                    </span>
                  </div>
                )}

              {hasCustomPaid && (isKhr ? changeDueKhr > 0 : changeDue > 0) && (
                <div className="flex items-center justify-between border-t pt-1.5 text-xs">
                  <span className="text-muted-foreground">
                    {t.sales.changeDue}
                  </span>
                  <span className="font-semibold text-emerald-600 tabular-nums">
                    {isKhr
                      ? `${formatKhrAmount(changeDueKhr)} · ${formatUsd(changeDue)}`
                      : `${formatUsd(changeDue)} · ${formatKhrAmount(changeDueKhr)}`}
                  </span>
                </div>
              )}
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>
              {t.sales.confirmSaleCancel}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={!canConfirmSale || isSubmitting}
              onClick={() => void handleCompleteSale()}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {t.sales.confirmSaleConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <SaleReceiptDialog
        sale={completedSale}
        open={receiptOpen}
        onOpenChange={setReceiptOpen}
        onNewSale={handleNewSale}
        currency={currency}
      />

      <CustomerFormDialog
        key={
          createCustomerOpen
            ? "quick-create-customer-open"
            : "quick-create-customer-closed"
        }
        open={createCustomerOpen}
        onOpenChange={setCreateCustomerOpen}
        editingCustomer={null}
        onSubmit={handleQuickCreateCustomer}
      />

      <SaleImagePreviewDialog
        item={previewItem}
        open={previewOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPreviewItem(null)
        }}
        currency={currency}
        inCartQty={previewItem ? (cartQtyMap.get(previewItem.id) ?? 0) : 0}
        isOutOfStock={
          previewItem ? SALES_STOCK_ENABLED && previewItem.stock === 0 : false
        }
        onAddToCart={(item) => handleAddToCart(item)}
      />

      <PauseSaleDialog
        key={pauseDialogOpen ? "pause-sale-open" : "pause-sale-closed"}
        open={pauseDialogOpen}
        onOpenChange={setPauseDialogOpen}
        customerName={selectedCustomer.name}
        itemCount={totalItemsCount}
        formattedTotal={
          isKhr ? formatKhrAmount(grandTotalKhr) : formatUsd(grandTotal)
        }
        initialNote={activeHeldSale?.note ?? ""}
        isSubmitting={isHoldingSale}
        onConfirm={handlePauseCurrentSale}
      />

      <PausedSalesSheet
        open={pausedSheetOpen}
        onOpenChange={setPausedSheetOpen}
        heldSales={heldSales}
        activeHeldSaleId={activeHeldSale?.id ?? null}
        formatPrice={formatPrice}
        resumingId={resumingHeldId}
        discardingId={discardingHeldId}
        onResume={handleRequestResumeHeldSale}
        onDiscard={(id) => void handleDiscardHeldSale(id)}
      />

      <ResumeConflictDialog
        open={pendingResumeSale !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingResumeSale(null)
        }}
        targetHoldCode={pendingResumeSale?.holdCode ?? ""}
        isBusy={isHoldingSale || resumingHeldId !== null}
        onSwap={handleSwapAndResume}
        onReplace={handleReplaceAndResume}
      />
    </div>
  )
}

export default SaleView
