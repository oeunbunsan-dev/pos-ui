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

export const INITIAL_ITEMS: PosItem[] = [
  {
    id: "item-1",
    name: "Origin",
    upc: "",
    categoryFullPath: "skincare",
    costPrice: 20.0,
    sellingPrice: 25.0,
    quantity: null,
    imageTone: "amber",
  },
  {
    id: "item-2",
    name: "Origin Serum",
    upc: "",
    categoryFullPath: "Origin",
    costPrice: 0.0,
    sellingPrice: 0.0,
    quantity: null,
    imageTone: null,
  },
  {
    id: "item-3",
    name: "sdfasd",
    upc: "",
    categoryFullPath: "sdf",
    costPrice: 0.0,
    sellingPrice: 0.0,
    quantity: null,
    imageTone: null,
  },
  {
    id: "item-4",
    name: "dis",
    upc: "",
    categoryFullPath: "បញ្ចុះតម្លៃ",
    costPrice: -1.0,
    sellingPrice: 0.0,
    quantity: 1,
    imageTone: null,
  },
  {
    id: "item-5",
    name: "បញ្ចុះតម្លៃ",
    upc: "",
    categoryFullPath: "បញ្ចុះតម្លៃ",
    costPrice: 0.0,
    sellingPrice: 0.0,
    quantity: null,
    imageTone: null,
  },
  {
    id: "item-6",
    name: "Spay",
    upc: "90987453222",
    categoryFullPath: "Spray",
    costPrice: 0.0,
    sellingPrice: 0.0,
    quantity: null,
    imageTone: null,
  },
  {
    id: "item-7",
    name: "កង់ ក្មេង",
    upc: "",
    categoryFullPath: "AB",
    costPrice: 0.0,
    sellingPrice: 0.0,
    quantity: 21,
    imageTone: "emerald",
  },
  {
    id: "item-8",
    name: "GW4",
    upc: "012230794",
    categoryFullPath: "GW4",
    costPrice: 0.0,
    sellingPrice: 0.0,
    quantity: 0,
    imageTone: null,
  },
  {
    id: "item-9",
    name: "ber",
    upc: "",
    categoryFullPath: "AB",
    costPrice: 1.5,
    sellingPrice: 2.0,
    quantity: 91,
    imageTone: null,
  },
  {
    id: "item-10",
    name: "Vitamin C Toner",
    upc: "88501234567",
    categoryFullPath: "skincare",
    costPrice: 12.0,
    sellingPrice: 18.5,
    quantity: 34,
    imageTone: "blue",
  },
  {
    id: "item-11",
    name: "Hydrating Mist",
    upc: "88509876543",
    categoryFullPath: "Spray",
    costPrice: 7.5,
    sellingPrice: 12.0,
    quantity: 16,
    imageTone: null,
  },
  {
    id: "item-12",
    name: "កាហ្វេទឹកដោះគោ",
    upc: "88401122334",
    categoryFullPath: "Beverages",
    costPrice: 1.2,
    sellingPrice: 2.5,
    quantity: 48,
    imageTone: "amber",
  },
  {
    id: "item-13",
    name: "Sunscreen SPF50",
    upc: "88505544332",
    categoryFullPath: "skincare",
    costPrice: 9.0,
    sellingPrice: 14.0,
    quantity: 3,
    imageTone: "rose",
  },
  {
    id: "item-14",
    name: "តែបៃតង",
    upc: "88409988776",
    categoryFullPath: "Beverages",
    costPrice: 0.8,
    sellingPrice: 1.75,
    quantity: 65,
    imageTone: "emerald",
  },
]

export function formatCurrency(value: number): string {
  const isNegative = value < 0
  const formatted = `$${Math.abs(value).toFixed(2)}`
  return isNegative ? `-${formatted}` : formatted
}
