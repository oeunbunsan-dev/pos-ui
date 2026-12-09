import { apiInstance } from "../core"

export type EmployeeRole = "admin" | "manager" | "cashier" | "inventory"

export type PermissionModule =
  | "dashboard"
  | "sales"
  | "customers"
  | "items"
  | "suppliers"
  | "receiving"
  | "reports"
  | "employees"
  | "settings"
  | "audit_logs"
  | "roles"

export interface ModuleCrudPermissions {
  canCreate: boolean
  canView: boolean
  canEdit: boolean
  canDelete: boolean
}

export interface RolePermissionItem extends ModuleCrudPermissions {
  module: PermissionModule
}

export interface RoleSummary {
  role: EmployeeRole
  userCount: number
  isSystemAdmin: boolean
  permissions: RolePermissionItem[]
}

export interface RolesListResponse {
  roles: RoleSummary[]
  modules: PermissionModule[]
}

export interface RolePermissionsResponse {
  role: EmployeeRole
  isSystemAdmin: boolean
  permissions: RolePermissionItem[]
}

export interface MyPermissionsResponse {
  role: EmployeeRole
  isSystemAdmin: boolean
  permissions: Record<PermissionModule, ModuleCrudPermissions>
}

class RoleService {
  async listRoles(): Promise<RolesListResponse> {
    const response = await apiInstance.get<{ data: RolesListResponse }>("/roles")
    return response.data.data
  }

  async getRolePermissions(role: EmployeeRole): Promise<RolePermissionsResponse> {
    const response = await apiInstance.get<{ data: RolePermissionsResponse }>(
      `/roles/${role}/permissions`,
    )
    return response.data.data
  }

  async updateRolePermissions(
    role: EmployeeRole,
    permissions: RolePermissionItem[],
  ): Promise<RolePermissionsResponse> {
    const response = await apiInstance.put<{
      message: string
      data: RolePermissionsResponse
    }>(`/roles/${role}/permissions`, { permissions })
    return response.data.data
  }

  async getMyPermissions(): Promise<MyPermissionsResponse> {
    const response = await apiInstance.get<{ data: MyPermissionsResponse }>(
      "/roles/my-permissions",
    )
    return response.data.data
  }
}

export const roleService = new RoleService()
