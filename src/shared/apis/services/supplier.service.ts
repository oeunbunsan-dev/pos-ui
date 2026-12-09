import { apiInstance } from "../core"

export interface SupplierListParams {
  search?: string
  location?: string
  page?: number
  limit?: number
}

export interface SupplierApiRecord {
  id: string
  personId: number
  companyName: string
  contactName?: string | null
  email?: string | null
  phoneNumber?: string | null
  accountNumber?: string | null
  location: string
  address?: string | null
  balance: number | string
}

export interface SupplierInput {
  companyName: string
  contactName?: string
  email?: string
  phoneNumber?: string
  accountNumber?: string
  location: string
  address?: string
  balance?: number
}

export interface SupplierListResponse {
  data: SupplierApiRecord[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

class SupplierService {
  // List suppliers with search, location filter, and pagination
  getSuppliers = async (
    params: SupplierListParams = {},
  ): Promise<SupplierListResponse> => {
    const res = await apiInstance.get<SupplierListResponse>("/suppliers", {
      params,
    })
    return res.data
  }

  // Create a new supplier
  createSupplier = async (data: SupplierInput): Promise<SupplierApiRecord> => {
    const res = await apiInstance.post<SupplierApiRecord>("/suppliers", data)
    return res.data
  }

  // Get supplier by id
  getSupplierById = async (id: string): Promise<SupplierApiRecord> => {
    const res = await apiInstance.get<SupplierApiRecord>(`/suppliers/${id}`)
    return res.data
  }

  // Update supplier details
  updateSupplier = async (
    id: string,
    data: Partial<SupplierInput>,
  ): Promise<SupplierApiRecord> => {
    const res = await apiInstance.patch<SupplierApiRecord>(
      `/suppliers/${id}`,
      data,
    )
    return res.data
  }

  // Delete a supplier
  deleteSupplier = async (id: string): Promise<void> => {
    await apiInstance.delete(`/suppliers/${id}`)
  }

  // Bulk delete suppliers by IDs
  bulkDeleteSuppliers = async (ids: string[]): Promise<void> => {
    await apiInstance.post("/suppliers/bulk-delete", { ids })
  }
}

export const supplierService = new SupplierService()
