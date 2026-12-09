export type EmployeeRole = "admin" | "manager" | "cashier" | "inventory"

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
  manager: ["sales", "items", "customers", "suppliers", "receiving", "reports"],
  cashier: ["sales", "customers"],
  inventory: ["items", "suppliers", "receiving"],
}

export const INITIAL_EMPLOYEES: Employee[] = [
  {
    id: "emp-1",
    personId: 1,
    name: "SMALL Operation",
    username: "admin",
    email: "admin@pos.local",
    phoneNumber: "012888001",
    role: "admin",
    location: "Phnom Penh",
    active: true,
    permissions: [...ALL_PERMISSIONS],
  },
  {
    id: "emp-2",
    personId: 2,
    name: "សុខា រស្មី",
    username: "sokha.mgr",
    email: "sokha@pos.local",
    phoneNumber: "015667788",
    role: "manager",
    location: "Phnom Penh",
    active: true,
    permissions: [
      "sales",
      "items",
      "customers",
      "suppliers",
      "receiving",
      "reports",
    ],
  },
  {
    id: "emp-3",
    personId: 3,
    name: "Dara Pisey",
    username: "pisey.cashier",
    email: "pisey@pos.local",
    phoneNumber: "077223344",
    role: "cashier",
    location: "Phnom Penh",
    active: true,
    permissions: ["sales", "customers"],
  },
  {
    id: "emp-4",
    personId: 4,
    name: "ចាន់ វិចិត្រ",
    username: "vichetr.stock",
    email: "vichetr@pos.local",
    phoneNumber: "092445566",
    role: "inventory",
    location: "Siem Reap",
    active: true,
    permissions: ["items", "suppliers", "receiving"],
  },
  {
    id: "emp-5",
    personId: 5,
    name: "Sreynich Heng",
    username: "sreynich",
    email: "sreynich@pos.local",
    phoneNumber: "089112299",
    role: "cashier",
    location: "Siem Reap",
    active: true,
    permissions: ["sales", "customers"],
  },
  {
    id: "emp-6",
    personId: 6,
    name: "កញ្ញា ម៉ាលី",
    username: "maly.pos",
    email: "maly@pos.local",
    phoneNumber: "016778800",
    role: "cashier",
    location: "Battambang",
    active: false,
    permissions: ["sales", "customers"],
  },
  {
    id: "emp-7",
    personId: 7,
    name: "Vannak Chea",
    username: "vannak.inv",
    email: "vannak@pos.local",
    phoneNumber: "096889911",
    role: "inventory",
    location: "Phnom Penh",
    active: true,
    permissions: ["items", "suppliers", "receiving"],
  },
]

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "ST"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}
