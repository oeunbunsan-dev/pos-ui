export type EmployeeRole = "admin" | "cashier"

export type PermissionModule =
  | "sales"
  | "items"
  | "customers"
  | "suppliers"
  | "receiving"
  | "reports"
  | "employees"

export interface Employee {
  id: string
  personId: number
  name: string
  username: string
  email: string
  phoneNumber: string
  role: EmployeeRole
  location: string
  avatarUrl?: string | null
  active: boolean
  permissions: PermissionModule[]
}

export const ALL_PERMISSIONS: PermissionModule[] = [
  "sales",
  "items",
  "customers",
  "suppliers",
  "receiving",
  "reports",
  "employees",
]

export const ROLE_DEFAULT_PERMISSIONS: Record<
  EmployeeRole,
  PermissionModule[]
> = {
  admin: [...ALL_PERMISSIONS],
  cashier: ["sales", "customers"],
}

export const INITIAL_EMPLOYEES: Employee[] = []

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "ST"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}
