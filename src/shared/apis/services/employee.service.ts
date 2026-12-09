import { apiInstance } from "../core"

export type EmployeeRole = "admin" | "manager" | "cashier" | "inventory"

export type EmployeePermission =
  | "sales"
  | "items"
  | "customers"
  | "suppliers"
  | "receiving"
  | "reports"
  | "employees"

export interface EmployeeListParams {
  page?: number
  limit?: number
  search?: string
  role?: EmployeeRole
}

export interface EmployeeApiRecord {
  id: string
  personId: number
  name: string
  username: string
  email?: string | null
  phoneNumber?: string | null
  role: EmployeeRole
  location: string
  avatarUrl?: string | null
  active: boolean
  permissions: EmployeePermission[]
  createdAt?: string
  updatedAt?: string
}

export interface CreateEmployeeInput {
  name: string
  username: string
  email?: string | null
  phoneNumber?: string | null
  password: string
  role: EmployeeRole
  location?: string
  avatarUrl?: string | null
  active?: boolean
  permissions?: EmployeePermission[]
}

export interface UpdateEmployeeInput {
  name?: string
  username?: string
  email?: string | null
  phoneNumber?: string | null
  password?: string
  role?: EmployeeRole
  location?: string
  avatarUrl?: string | null
  active?: boolean
  permissions?: EmployeePermission[]
}

export interface EmployeeListResponse {
  data: EmployeeApiRecord[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface BulkDeleteEmployeesResponse {
  deletedCount: number
  ids: string[]
}

class EmployeeService {
  listEmployees = async (
    params: EmployeeListParams = {},
  ): Promise<EmployeeListResponse> => {
    const response = await apiInstance.get<EmployeeListResponse>("/employees", {
      params,
    })
    return response.data
  }

  getEmployeeById = async (id: string): Promise<EmployeeApiRecord> => {
    const response = await apiInstance.get<{ data: EmployeeApiRecord }>(
      `/employees/${id}`,
    )
    return response.data.data
  }

  createEmployee = async (
    data: CreateEmployeeInput,
  ): Promise<EmployeeApiRecord> => {
    const response = await apiInstance.post<{
      message: string
      data: EmployeeApiRecord
    }>("/employees", data)
    return response.data.data
  }

  updateEmployee = async (
    id: string,
    data: UpdateEmployeeInput,
  ): Promise<EmployeeApiRecord> => {
    const response = await apiInstance.patch<{
      message: string
      data: EmployeeApiRecord
    }>(`/employees/${id}`, data)
    return response.data.data
  }

  deleteEmployee = async (id: string): Promise<{ id: string }> => {
    const response = await apiInstance.delete<{
      message: string
      data: { id: string }
    }>(`/employees/${id}`)
    return response.data.data
  }

  bulkDeleteEmployees = async (
    ids: string[],
  ): Promise<BulkDeleteEmployeesResponse> => {
    const response = await apiInstance.post<{
      message: string
      data: BulkDeleteEmployeesResponse
    }>("/employees/bulk-delete", { ids })
    return response.data.data
  }

  updateEmployeeStatus = async (
    id: string,
    active: boolean,
  ): Promise<EmployeeApiRecord> => {
    const response = await apiInstance.patch<{
      message: string
      data: EmployeeApiRecord
    }>(`/employees/${id}/status`, { active })
    return response.data.data
  }
}

export const employeeService = new EmployeeService()
