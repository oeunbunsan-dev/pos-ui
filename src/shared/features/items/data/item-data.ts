export interface PosItemUnit {
  id?: string
  unitName: string
  conversionFactor: number
  barcode: string
  costPrice: number
  sellingPrice: number
  isBaseUnit: boolean
  isDefaultSale: boolean
  isDefaultReceive: boolean
}

export interface PosItem {
  id: string
  name: string
  upc: string
  categoryFullPath: string
  baseUnit?: string
  costPrice: number
  sellingPrice: number
  quantity: number | null
  lowStockThreshold?: number
  imageUrl?: string | null
  imageTone?: "amber" | "emerald" | "blue" | "rose" | null
  needsReview?: boolean
  notes?: string | null
  units?: PosItemUnit[]
}

export const ITEM_CATEGORIES = [
  "skincare",
  "Origin",
  "sdf",
  "បញ្ចុះតម្លៃ",
  "Spray",
  "AB",
  "GW4",
  "Beverages",
] as const

export const INITIAL_ITEMS: PosItem[] = []

export function formatCurrency(value: number): string {
  const isNegative = value < 0
  const formatted = `$${Math.abs(value).toFixed(2)}`
  return isNegative ? `-${formatted}` : formatted
}
