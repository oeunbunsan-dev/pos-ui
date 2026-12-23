import { apiInstance } from "../core"

export interface CustomerListParams {
  search?: string
  location?: string
  page?: number
  limit?: number
}

export interface CustomerApiRecord {
  id: string
  personId: number
  name: string
  phoneNumber?: string | null
  address1?: string | null
  location: string
  avatarUrl?: string | null
  debtBalance?: number | string
}

export type DebtLedgerEntryType =
  | "sale_credit"
  | "repayment"
  | "refund"
  | "adjustment"

export interface CustomerDebtLedgerEntry {
  id: string
  customerId: string
  saleId: string | null
  invoiceNo: string | null
  employeeId: string | null
  employeeName: string | null
  type: DebtLedgerEntryType
  amount: number
  balanceBefore: number
  balanceAfter: number
  paymentMethod: "cash" | "khqr" | "card"
  note: string | null
  createdAt: string
}

export interface CustomerDebtHistoryResponse {
  customer: CustomerApiRecord
  entries: CustomerDebtLedgerEntry[]
}

export interface CustomerPurchaseLine {
  id: string
  itemId: string | null
  itemName: string
  unitName: string
  conversionFactor: number
  unitPrice: number
  quantity: number
  baseQuantity: number
  lineTotal: number
}

export interface CustomerPurchaseSale {
  id: string
  invoiceNo: string
  employeeId: string
  employeeName: string | null
  paymentMethod: "cash" | "khqr" | "card"
  subtotal: number
  discountPercent: number
  discountAmount: number
  total: number
  khrRate: number
  totalKhr: number
  paid: number
  remainingDebt: number
  change: number
  status: "completed" | "refunded"
  createdAt: string
  lines: CustomerPurchaseLine[]
}

export interface CustomerPurchaseSummary {
  totalOrders: number
  completedOrders: number
  refundedOrders: number
  totalSpent: number
  totalPaid: number
  totalItemsBought: number
  lastPurchaseAt: string | null
}

export interface CustomerPurchaseHistoryResponse {
  data: {
    customer: CustomerApiRecord
    summary: CustomerPurchaseSummary
    sales: CustomerPurchaseSale[]
  }
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface RecordRepaymentInput {
  amount: number
  paymentMethod?: "cash" | "khqr" | "card"
  note?: string
}

export interface RecordRepaymentResponse {
  customer: CustomerApiRecord
  entry: CustomerDebtLedgerEntry
  change: number
}

export interface CustomerInput {
  name: string
  phoneNumber?: string
  address1?: string
  location: string
  avatarUrl?: string | null
}

export interface CustomerListResponse {
  data: CustomerApiRecord[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

class CustomerService {
  listCustomers = async (
    params: CustomerListParams = {},
  ): Promise<CustomerListResponse> => {
    const response = await apiInstance.get<CustomerListResponse>(
      "/customers",
      { params },
    )
    return response.data
  }

  createCustomer = async (
    customerData: CustomerInput,
  ): Promise<CustomerApiRecord> => {
    const response = await apiInstance.post<
      CustomerApiRecord | { data: CustomerApiRecord }
    >(
      "/customers",
      customerData,
    )
    const body = response.data
    return "data" in body && body.data ? body.data : (body as CustomerApiRecord)
  }

  getCustomerById = async (
    customerId: string,
  ): Promise<CustomerApiRecord> => {
    const response = await apiInstance.get<CustomerApiRecord>(
      `/customers/${customerId}`,
    )
    return response.data
  }

  updateCustomer = async (
    customerId: string,
    customerData: Partial<CustomerInput>,
  ): Promise<CustomerApiRecord> => {
    const response = await apiInstance.patch<CustomerApiRecord>(
      `/customers/${customerId}`,
      customerData,
    )
    return response.data
  }

  deleteCustomer = async (customerId: string): Promise<void> => {
    await apiInstance.delete(`/customers/${customerId}`)
  }

  bulkDeleteCustomers = async (customerIds: string[]): Promise<void> => {
    await apiInstance.post("/customers/bulk-delete", { ids: customerIds })
  }

  getPurchaseHistory = async (
    customerId: string,
    params: { page?: number; limit?: number; status?: "completed" | "refunded" } = {},
  ): Promise<CustomerPurchaseHistoryResponse> => {
    const response = await apiInstance.get<CustomerPurchaseHistoryResponse>(
      `/customers/${customerId}/purchase-history`,
      { params },
    )
    return response.data
  }

  getDebtHistory = async (
    customerId: string,
  ): Promise<CustomerDebtHistoryResponse> => {
    const response = await apiInstance.get<{ data: CustomerDebtHistoryResponse }>(
      `/customers/${customerId}/debt-history`,
    )
    return response.data.data
  }

  recordRepayment = async (
    customerId: string,
    payload: RecordRepaymentInput,
  ): Promise<RecordRepaymentResponse> => {
    const response = await apiInstance.post<{ data: RecordRepaymentResponse }>(
      `/customers/${customerId}/repayments`,
      payload,
    )
    return response.data.data
  }
}

export const customerService = new CustomerService()
