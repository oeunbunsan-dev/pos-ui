export type PaymentMethod = "cash" | "khqr" | "card"
export type SaleCurrency = "usd" | "khr"
export type LineDiscountType = "percent" | "amount"

export interface SaleItemUnit {
  id: string
  unitName: string
  conversionFactor: number
  barcode: string | null
  costPrice: number
  sellingPrice: number
  isBaseUnit: boolean
  isDefaultSale: boolean
  isDefaultReceive: boolean
}

export interface SaleCatalogItem {
  id: string
  name: string
  upc: string
  category: string
  baseUnit?: string
  price: number
  stock: number | null
  lowStockThreshold?: number
  imageUrl?: string | null
  accent: "blue" | "emerald" | "amber" | "rose" | "violet"
  units?: SaleItemUnit[]
}

export interface CartLine {
  lineKey: string
  item: SaleCatalogItem
  unitId: string | null
  unitName: string
  conversionFactor: number
  unitPrice: number
  quantity: number
  discountType?: LineDiscountType
  discountValue?: number
  discountAmount?: number
}

export function computeCartLinePricing(line: CartLine): {
  grossTotal: number
  discountAmount: number
  netTotal: number
} {
  const grossTotal = Math.max(0, line.unitPrice * line.quantity)
  if (typeof line.discountAmount === "number" && Number.isFinite(line.discountAmount)) {
    const clamped = Math.min(grossTotal, Math.max(0, line.discountAmount))
    return {
      grossTotal,
      discountAmount: clamped,
      netTotal: Math.max(0, grossTotal - clamped),
    }
  }
  const value = Number.isFinite(line.discountValue) ? Math.max(0, line.discountValue ?? 0) : 0
  if (value <= 0) {
    return { grossTotal, discountAmount: 0, netTotal: grossTotal }
  }
  const type: LineDiscountType = line.discountType === "amount" ? "amount" : "percent"
  const discountAmount =
    type === "percent"
      ? grossTotal * (Math.min(100, value) / 100)
      : Math.min(grossTotal, value)
  return {
    grossTotal,
    discountAmount,
    netTotal: Math.max(0, grossTotal - discountAmount),
  }
}

export interface CompletedSale {
  invoiceNo: string
  date: string
  createdAt?: string
  customerName: string
  customerAddress?: string
  customerPhone?: string
  sellerName?: string
  paymentMethod: PaymentMethod
  lines: CartLine[]
  subtotal: number
  discountPercent: number
  discountAmount: number
  total: number
  previousDebt?: number
  totalDebt?: number
  remainingDebt?: number
  khrRate?: number
  paid: number
  change: number
}

export const KHR_RATE = 4100

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`
}

export function toKhrAmount(
  usdAmount: number,
  khrRate: number = KHR_RATE
): number {
  return Math.round((usdAmount * khrRate) / 100) * 100
}

export function formatKhrAmount(khrAmount: number): string {
  return `${Math.round(khrAmount).toLocaleString()} ៛`
}

export function formatKhr(
  usdAmount: number,
  khrRate: number = KHR_RATE
): string {
  return formatKhrAmount(toKhrAmount(usdAmount, khrRate))
}

export const SALE_CATEGORIES = [
  "skincare",
  "Beverages",
  "Spray",
  "AB",
  "Accessories",
] as const

export const SALE_CATALOG: SaleCatalogItem[] = []
