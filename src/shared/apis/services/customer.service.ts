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
    const response = await apiInstance.post<CustomerApiRecord>(
      "/customers",
      customerData,
    )
    return response.data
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
}

export const customerService = new CustomerService()
