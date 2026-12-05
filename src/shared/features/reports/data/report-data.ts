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
    grossSales: 2485.5,
    netProfit: 782.25,
    transactions: 38,
    chart: [
      { label: "08:00", revenue: 180, profit: 58 },
      { label: "10:00", revenue: 390, profit: 124 },
      { label: "12:00", revenue: 540, profit: 172 },
      { label: "14:00", revenue: 465, profit: 148 },
      { label: "16:00", revenue: 520, profit: 162 },
      { label: "18:00", revenue: 390.5, profit: 118.25 },
    ],
  },
  week: {
    grossSales: 14820.0,
    netProfit: 4610.4,
    transactions: 194,
    chart: [
      { label: "Mon", revenue: 1820, profit: 560 },
      { label: "Tue", revenue: 2140, profit: 670 },
      { label: "Wed", revenue: 1960, profit: 605 },
      { label: "Thu", revenue: 2480, profit: 785 },
      { label: "Fri", revenue: 2310, profit: 720 },
      { label: "Sat", revenue: 2590, profit: 815 },
      { label: "Sun", revenue: 1520, profit: 455.4 },
    ],
  },
  month: {
    grossSales: 48620.0,
    netProfit: 15120.8,
    transactions: 642,
    chart: [
      { label: "W1", revenue: 11240, profit: 3490 },
      { label: "W2", revenue: 14850, profit: 4620 },
      { label: "W3", revenue: 10910, profit: 3390 },
      { label: "W4", revenue: 11620, profit: 3620.8 },
    ],
  },
  year: {
    grossSales: 412800.0,
    netProfit: 128450.0,
    transactions: 5480,
    chart: [
      { label: "Q1", revenue: 94200, profit: 29100 },
      { label: "Q2", revenue: 108600, profit: 33950 },
      { label: "Q3", revenue: 98400, profit: 30600 },
      { label: "Q4", revenue: 111600, profit: 34800 },
    ],
  },
}

export const DETAILED_SALES_ROWS: DetailedSaleRow[] = [
  {
    id: "sale-1",
    invoiceNo: "#INV-2026-0970",
    dateTime: "04 Dec · 14:20",
    customer: "មាន មាន",
    itemsCount: 4,
    paymentMethod: "khqr",
    total: 74.5,
    profit: 22.8,
    status: "completed",
  },
  {
    id: "sale-2",
    invoiceNo: "#INV-2026-0969",
    dateTime: "04 Dec · 13:52",
    customer: "Thyda",
    itemsCount: 2,
    paymentMethod: "cash",
    total: 43.5,
    profit: 14.0,
    status: "completed",
  },
  {
    id: "sale-3",
    invoiceNo: "#INV-2026-0968",
    dateTime: "04 Dec · 13:18",
    customer: "លីណា",
    itemsCount: 3,
    paymentMethod: "khqr",
    total: 52.0,
    profit: 16.5,
    status: "completed",
  },
  {
    id: "sale-4",
    invoiceNo: "#INV-2026-0967",
    dateTime: "04 Dec · 12:41",
    customer: "Chantha",
    itemsCount: 1,
    paymentMethod: "card",
    total: 35.0,
    profit: 11.2,
    status: "completed",
  },
  {
    id: "sale-5",
    invoiceNo: "#INV-2026-0966",
    dateTime: "04 Dec · 11:55",
    customer: "Theary",
    itemsCount: 5,
    paymentMethod: "cash",
    total: 18.75,
    profit: 6.1,
    status: "refunded",
  },
  {
    id: "sale-6",
    invoiceNo: "#INV-2026-0965",
    dateTime: "04 Dec · 11:10",
    customer: "សុខ ដារ៉ា",
    itemsCount: 6,
    paymentMethod: "khqr",
    total: 112.0,
    profit: 36.4,
    status: "completed",
  },
  {
    id: "sale-7",
    invoiceNo: "#INV-2026-0964",
    dateTime: "04 Dec · 10:25",
    customer: "sokha",
    itemsCount: 2,
    paymentMethod: "cash",
    total: 27.0,
    profit: 8.5,
    status: "completed",
  },
]

export const SUMMARY_ITEMS_ROWS: SummaryItemRow[] = [
  {
    id: "si-1",
    name: "Origin",
    category: "skincare",
    qtySold: 42,
    revenue: 1050.0,
    cost: 840.0,
    profit: 210.0,
  },
  {
    id: "si-2",
    name: "កង់ ក្មេង",
    category: "AB",
    qtySold: 18,
    revenue: 630.0,
    cost: 414.0,
    profit: 216.0,
  },
  {
    id: "si-3",
    name: "Vitamin C Toner",
    category: "skincare",
    qtySold: 29,
    revenue: 464.0,
    cost: 348.0,
    profit: 116.0,
  },
  {
    id: "si-4",
    name: "កាហ្វេទឹកដោះគោ",
    category: "Beverages",
    qtySold: 96,
    revenue: 240.0,
    cost: 115.2,
    profit: 124.8,
  },
  {
    id: "si-5",
    name: "Sunscreen SPF50",
    category: "skincare",
    qtySold: 15,
    revenue: 210.0,
    cost: 135.0,
    profit: 75.0,
  },
  {
    id: "si-6",
    name: "Hydrating Mist",
    category: "Spray",
    qtySold: 14,
    revenue: 168.0,
    cost: 105.0,
    profit: 63.0,
  },
  {
    id: "si-7",
    name: "តែបៃតង",
    category: "Beverages",
    qtySold: 74,
    revenue: 129.5,
    cost: 59.2,
    profit: 70.3,
  },
]

export const PAYMENT_SUMMARY_ROWS: PaymentSummaryRow[] = [
  {
    method: "khqr",
    transactions: 19,
    total: 1292.5,
    share: 52,
  },
  {
    method: "cash",
    transactions: 14,
    total: 845.0,
    share: 34,
  },
  {
    method: "card",
    transactions: 5,
    total: 348.0,
    share: 14,
  },
]
