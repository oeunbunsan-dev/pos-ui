export type ReceivingMode = "receive" | "return"
export type ReceivingPaymentType = "cash" | "bank" | "credit"

export interface ReceivingLine {
  itemId: string
  name: string
  upc: string
  unitCost: number
  quantity: number
}

export interface ReceivingRecord {
  id: string
  poNumber: string
  date: string
  supplierName: string
  location: string
  totalUnits: number
  totalCost: number
  paymentType: ReceivingPaymentType
  mode: ReceivingMode
}

export const INITIAL_RECEIVING_HISTORY: ReceivingRecord[] = [
  {
    id: "rec-1",
    poNumber: "PO-2026-0411",
    date: "04 Dec · 11:30",
    supplierName: "Origin Beauty Distribution",
    location: "Phnom Penh",
    totalUnits: 60,
    totalCost: 1120.0,
    paymentType: "bank",
    mode: "receive",
  },
  {
    id: "rec-2",
    poNumber: "PO-2026-0410",
    date: "03 Dec · 16:05",
    supplierName: "Mekong Beverage Co., Ltd",
    location: "Phnom Penh",
    totalUnits: 140,
    totalCost: 168.0,
    paymentType: "cash",
    mode: "receive",
  },
  {
    id: "rec-3",
    poNumber: "PO-2026-0409",
    date: "02 Dec · 14:15",
    supplierName: "ក្រុមហ៊ុន អង្គរ ផ្គត់ផ្គង់",
    location: "Siem Reap",
    totalUnits: 25,
    totalCost: 345.5,
    paymentType: "credit",
    mode: "receive",
  },
  {
    id: "rec-4",
    poNumber: "RET-2026-0018",
    date: "01 Dec · 09:50",
    supplierName: "Siam Skincare Imports",
    location: "Phnom Penh",
    totalUnits: 6,
    totalCost: 72.0,
    paymentType: "credit",
    mode: "return",
  },
]
