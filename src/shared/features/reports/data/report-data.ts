import type { PaymentMethod } from "@/src/shared/features/sales/data/sale-data"

export type ReportRange = "today" | "week" | "month" | "year"

export interface ReportChartPoint {
  label: string
  revenue: number
  profit: number
}

export interface DetailedSaleRow {
  id: string
  invoiceNo: string
  dateTime: string
  customer: string
  itemsCount: number
  paymentMethod: PaymentMethod
  total: number
  profit: number
  status: "completed" | "refunded"
}

export interface SummaryItemRow {
  id: string
  name: string
  category: string
  qtySold: number
  revenue: number
  cost: number
  profit: number
}

export interface PaymentSummaryRow {
  method: PaymentMethod
  transactions: number
  total: number
  share: number
}

export interface RangeMetrics {
  grossSales: number
  netProfit: number
  transactions: number
  chart: ReportChartPoint[]
}

export const REPORT_RANGE_DATA: Record<ReportRange, RangeMetrics> = {
  today: {
    grossSales: 0,
    netProfit: 0,
    transactions: 0,
    chart: [
      { label: "08:00", revenue: 0, profit: 0 },
      { label: "10:00", revenue: 0, profit: 0 },
      { label: "12:00", revenue: 0, profit: 0 },
      { label: "14:00", revenue: 0, profit: 0 },
      { label: "16:00", revenue: 0, profit: 0 },
      { label: "18:00", revenue: 0, profit: 0 },
    ],
  },
  week: {
    grossSales: 0,
    netProfit: 0,
    transactions: 0,
    chart: [
      { label: "Mon", revenue: 0, profit: 0 },
      { label: "Tue", revenue: 0, profit: 0 },
      { label: "Wed", revenue: 0, profit: 0 },
      { label: "Thu", revenue: 0, profit: 0 },
      { label: "Fri", revenue: 0, profit: 0 },
      { label: "Sat", revenue: 0, profit: 0 },
      { label: "Sun", revenue: 0, profit: 0 },
    ],
  },
  month: {
    grossSales: 0,
    netProfit: 0,
    transactions: 0,
    chart: [
      { label: "W1", revenue: 0, profit: 0 },
      { label: "W2", revenue: 0, profit: 0 },
      { label: "W3", revenue: 0, profit: 0 },
      { label: "W4", revenue: 0, profit: 0 },
    ],
  },
  year: {
    grossSales: 0,
    netProfit: 0,
    transactions: 0,
    chart: [
      { label: "Q1", revenue: 0, profit: 0 },
      { label: "Q2", revenue: 0, profit: 0 },
      { label: "Q3", revenue: 0, profit: 0 },
      { label: "Q4", revenue: 0, profit: 0 },
    ],
  },
}

export const DETAILED_SALES_ROWS: DetailedSaleRow[] = []

export const SUMMARY_ITEMS_ROWS: SummaryItemRow[] = []

export const PAYMENT_SUMMARY_ROWS: PaymentSummaryRow[] = [
  {
    method: "khqr",
    transactions: 0,
    total: 0,
    share: 0,
  },
  {
    method: "cash",
    transactions: 0,
    total: 0,
    share: 0,
  },
  {
    method: "card",
    transactions: 0,
    total: 0,
    share: 0,
  },
]
