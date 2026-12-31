import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  Clock,
  CloudDownload,
  DatabaseBackup,
  FolderKanban,
  Gauge,
  IdCard,
  ListOrdered,
  Network,
  Package,
  ReceiptText,
  Ruler,
  ScrollText,
  ShieldCheck,
  ShoppingCart,
  Tags,
  Truck,
  Users,
} from "lucide-react"
import type { PermissionModule } from "@/src/shared/apis/services/role.service"

export type NavSectionId =
  | "dashboard"
  | "customers"
  | "items"
  | "categories"
  | "units"
  | "suppliers"
  | "reports"
  | "receiving"
  | "sales"
  | "invoices"
  | "employees"
  | "roles"
  | "menuConfig"
  | "backup"
  | "dbSchema"
  | "auditLogs"

export interface NavItem {
  id: NavSectionId
  label: string
  href: string
  description: string
  icon: LucideIcon
  badge?: string
  adminOnly?: boolean
  permissionModule?: PermissionModule
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    description: "Store overview, KPIs, and sales analytics",
    icon: Gauge,
    permissionModule: "dashboard",
  },
  {
    id: "customers",
    label: "Customers",
    href: "/customers",
    description: "Manage customer profiles, loyalty, and purchase history",
    icon: Users,
    permissionModule: "customers",
  },
  {
    id: "items",
    label: "Items",
    href: "/items",
    description: "Manage products, pricing, categories, and stock levels",
    icon: Package,
    permissionModule: "items",
  },
  {
    id: "categories",
    label: "Categories",
    href: "/categories",
    description: "Create, edit, organize, and delete product categories",
    icon: Tags,
    permissionModule: "items",
  },
  {
    id: "units",
    label: "Unit Config",
    href: "/units",
    description: "Configure master units, category & brand packaging presets, and assign units to items",
    icon: Ruler,
    permissionModule: "items",
  },
  {
    id: "suppliers",
    label: "Suppliers",
    href: "/suppliers",
    description: "Manage vendor contacts and purchasing accounts",
    icon: Truck,
    permissionModule: "suppliers",
  },
  {
    id: "reports",
    label: "Reports",
    href: "/reports",
    description: "Detailed sales, inventory, and performance reports",
    icon: BarChart3,
    permissionModule: "reports",
  },
  {
    id: "receiving",
    label: "Receiving",
    href: "/receiving",
    description: "Record incoming stock shipments and supplier deliveries",
    icon: CloudDownload,
    permissionModule: "receiving",
  },
  {
    id: "sales",
    label: "Sales",
    href: "/sales",
    description: "Point of sale register, checkout, and order history",
    icon: ShoppingCart,
    permissionModule: "sales",
  },
  {
    id: "invoices",
    label: "Invoices",
    href: "/invoices",
    description: "Browse, search, view, and reprint all sales invoices",
    icon: ReceiptText,
    permissionModule: "sales",
  },
  {
    id: "employees",
    label: "Employees",
    href: "/employees",
    description: "Manage staff accounts, roles, and permissions",
    icon: IdCard,
    permissionModule: "employees",
  },
  {
    id: "roles",
    label: "Permissions",
    href: "/roles",
    description: "Configure dynamic CRUD permissions for each user role",
    icon: ShieldCheck,
    adminOnly: true,
    permissionModule: "roles",
  },
  {
    id: "menuConfig",
    label: "Seller Menu",
    href: "/menu-config",
    description: "Assign and rearrange sidebar menu items for the Seller role",
    icon: ListOrdered,
    adminOnly: true,
    permissionModule: "roles",
  },
  {
    id: "backup",
    label: "Backup & Restore",
    href: "/backup",
    description: "Export full JSON database backups and restore snapshots",
    icon: DatabaseBackup,
    adminOnly: true,
    permissionModule: "roles",
  },
  {
    id: "dbSchema",
    label: "DB Relationships",
    href: "/db-schema",
    description: "Visualize pos-api PostgreSQL tables, foreign keys, and ER relationships",
    icon: Network,
    adminOnly: true,
    permissionModule: "roles",
  },
  {
    id: "auditLogs",
    label: "Audit Logs",
    href: "/audit-logs",
    description: "Review admin activity trail, edits, refunds, and logins",
    icon: ScrollText,
    adminOnly: true,
    permissionModule: "audit_logs",
  },
]

export interface StatCardItem {
  id: string
  label: string
  value: string
  trend: string
  trendPositive?: boolean
  sublabel: string
  icon: LucideIcon
  accent: "blue" | "emerald" | "rose" | "amber"
}

export const KPI_STATS: StatCardItem[] = [
  {
    id: "total-sales",
    label: "Total Sales",
    value: "0",
    trend: "0%",
    trendPositive: true,
    sublabel: "vs last month",
    icon: ShoppingCart,
    accent: "blue",
  },
  {
    id: "total-customers",
    label: "Total Customers",
    value: "0",
    trend: "0%",
    trendPositive: true,
    sublabel: "active accounts",
    icon: Users,
    accent: "emerald",
  },
  {
    id: "total-items",
    label: "Total Items",
    value: "0",
    trend: "+0 new",
    trendPositive: true,
    sublabel: "in catalog",
    icon: Package,
    accent: "rose",
  },
  {
    id: "total-item-kits",
    label: "Total Item Kits",
    value: "0",
    trend: "Active",
    trendPositive: true,
    sublabel: "bundle packages",
    icon: FolderKanban,
    accent: "amber",
  },
]

export interface QuickActionItem {
  id: string
  title: string
  description: string
  icon: LucideIcon
  href: string
  accent: "blue" | "emerald" | "violet" | "amber"
}

export const QUICK_ACTIONS: QuickActionItem[] = [
  {
    id: "new-sale",
    title: "Start a New Sale",
    description: "Open register checkout and process a customer order",
    icon: ShoppingCart,
    href: "/sales",
    accent: "blue",
  },
  {
    id: "new-receiving",
    title: "Start a New Receiving",
    description: "Record incoming stock deliveries from suppliers",
    icon: CloudDownload,
    href: "/receiving",
    accent: "emerald",
  },
  {
    id: "detailed-sales-report",
    title: "Today's detailed sales report",
    description: "Review itemized transactions and payment breakdowns",
    icon: Clock,
    href: "/reports",
    accent: "violet",
  },
  {
    id: "summary-items-report",
    title: "Today's summary items report",
    description: "Inspect top-performing SKUs and inventory movement",
    icon: BarChart3,
    href: "/reports",
    accent: "amber",
  },
]

export interface SalesPoint {
  label: string
  sales: number
  orders: number
}

export const MONTHLY_SALES_DATA: SalesPoint[] = [
  { label: "01", sales: 0, orders: 0 },
  { label: "02", sales: 0, orders: 0 },
  { label: "03", sales: 0, orders: 0 },
  { label: "04", sales: 0, orders: 0 },
  { label: "05", sales: 0, orders: 0 },
  { label: "06", sales: 0, orders: 0 },
  { label: "09", sales: 0, orders: 0 },
  { label: "10", sales: 0, orders: 0 },
  { label: "11", sales: 0, orders: 0 },
  { label: "12", sales: 0, orders: 0 },
  { label: "16", sales: 0, orders: 0 },
  { label: "17", sales: 0, orders: 0 },
  { label: "18", sales: 0, orders: 0 },
  { label: "19", sales: 0, orders: 0 },
  { label: "23", sales: 0, orders: 0 },
  { label: "24", sales: 0, orders: 0 },
]

export const WEEKLY_SALES_DATA: SalesPoint[] = [
  { label: "Mon", sales: 0, orders: 0 },
  { label: "Tue", sales: 0, orders: 0 },
  { label: "Wed", sales: 0, orders: 0 },
  { label: "Thu", sales: 0, orders: 0 },
  { label: "Fri", sales: 0, orders: 0 },
  { label: "Sat", sales: 0, orders: 0 },
  { label: "Sun", sales: 0, orders: 0 },
]

export interface LanguageOption {
  code: string
  label: string
  flag: string
}

export const LANGUAGES: LanguageOption[] = [
  { code: "en", label: "English", flag: "🇺🇸" },
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "km", label: "ភាសាខ្មែរ", flag: "🇰🇭" },
]
