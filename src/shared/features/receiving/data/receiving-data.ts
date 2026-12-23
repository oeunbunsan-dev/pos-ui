export type ReceivingMode = "receive" | "return"
export type ReceivingPaymentType = "cash" | "bank" | "credit"

export interface ReceivingLine {
  itemId: string
  name: string
  upc: string
  unitName?: string
  sourceLineNo?: string
  supplierSku?: string
  supplierItemName?: string
  unitCost: number
  quantity: number
  isNewItem?: boolean
  newItemCategory?: string
  newItemSellingPrice?: number
  newItemNeedsReview?: boolean
  newItemNotes?: string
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

export const INITIAL_RECEIVING_HISTORY: ReceivingRecord[] = [];
