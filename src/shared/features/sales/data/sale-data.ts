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

export const SALE_CATALOG: SaleCatalogItem[] = [
  {
    id: "pos-1",
    name: "Origin",
    upc: "88500010001",
    category: "skincare",
    price: 25.0,
    stock: 24,
    accent: "amber",
  },
  {
    id: "pos-2",
    name: "Origin Serum",
    upc: "88500010002",
    category: "skincare",
    price: 18.5,
    stock: 15,
    accent: "blue",
  },
  {
    id: "pos-3",
    name: "Vitamin C Toner",
    upc: "88501234567",
    category: "skincare",
    price: 16.0,
    stock: 34,
    accent: "violet",
  },
  {
    id: "pos-4",
    name: "Sunscreen SPF50",
    upc: "88505544332",
    category: "skincare",
    price: 14.0,
    stock: 8,
    accent: "rose",
  },
  {
    id: "pos-5",
    name: "កាហ្វេទឹកដោះគោ",
    upc: "88401122334",
    category: "Beverages",
    price: 2.5,
    stock: 48,
    accent: "amber",
  },
  {
    id: "pos-6",
    name: "តែបៃតង",
    upc: "88409988776",
    category: "Beverages",
    price: 1.75,
    stock: 65,
    accent: "emerald",
  },
  {
    id: "pos-7",
    name: "Hydrating Mist",
    upc: "88509876543",
    category: "Spray",
    price: 12.0,
    stock: 16,
    accent: "blue",
  },
  {
    id: "pos-8",
    name: "Spay",
    upc: "90987453222",
    category: "Spray",
    price: 9.5,
    stock: 20,
    accent: "violet",
  },
  {
    id: "pos-9",
    name: "កង់ ក្មេង",
    upc: "88401122999",
    category: "AB",
    price: 35.0,
    stock: 21,
    accent: "emerald",
  },
  {
    id: "pos-10",
    name: "ber",
    upc: "88401122888",
    category: "AB",
    price: 2.0,
    stock: 91,
    accent: "blue",
  },
  {
    id: "pos-11",
    name: "ទឹកបរិសុទ្ធ 500ml",
    upc: "88405551111",
    category: "Beverages",
    price: 0.5,
    stock: 120,
    accent: "blue",
  },
  {
    id: "pos-12",
    name: "Gift Pouch Set",
    upc: "88407772222",
    category: "Accessories",
    price: 6.5,
    stock: 0,
    accent: "rose",
  },
]
