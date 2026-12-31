import type {
  DatabaseSchemaResponse,
  DbColumnSchema,
  DbEnumSchema,
  DbIndexSchema,
  DbRelationshipSchema,
  DbTableSchema,
  TableDomain,
} from "@/src/shared/apis/services/database.service"

interface ColumnDef {
  name: string
  dataType: string
  nullable?: boolean
  pk?: boolean
  unique?: boolean
  defaultValue?: string
  fk?: { table: string; column?: string; onDelete?: string }
}

interface TableDef {
  name: string
  domain: TableDomain
  columns: ColumnDef[]
  indexes?: { name: string; definition: string; isUnique?: boolean }[]
}

const RAW_TABLES: TableDef[] = [
  // Sales & POS
  {
    name: "customers",
    domain: "sales",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "person_id", dataType: "serial" },
      { name: "name", dataType: "varchar(180)" },
      { name: "email", dataType: "varchar(255)", nullable: true, unique: true },
      { name: "phone", dataType: "varchar(32)", nullable: true, unique: true },
      { name: "phone_number", dataType: "varchar(32)", nullable: true },
      { name: "address", dataType: "text", nullable: true },
      { name: "address_1", dataType: "text", nullable: true },
      { name: "location", dataType: "varchar(120)", defaultValue: "'Phnom Penh'" },
      { name: "avatar_url", dataType: "text", nullable: true },
      { name: "loyalty_points", dataType: "integer", defaultValue: "0" },
      { name: "debt_balance", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "sales",
    domain: "sales",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "invoice_no", dataType: "varchar(40)", unique: true },
      { name: "customer_id", dataType: "uuid", nullable: true, fk: { table: "customers", onDelete: "SET NULL" } },
      { name: "employee_id", dataType: "uuid", fk: { table: "employees", onDelete: "RESTRICT" } },
      { name: "payment_method", dataType: "enum(sale_payment_method)", defaultValue: "'cash'" },
      { name: "subtotal", dataType: "numeric(12,2)" },
      { name: "discount_percent", dataType: "numeric(5,2)", defaultValue: "0" },
      { name: "discount_amount", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "total", dataType: "numeric(12,2)" },
      { name: "previous_debt", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "total_debt", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "khr_rate", dataType: "integer", defaultValue: "4100" },
      { name: "total_khr", dataType: "integer" },
      { name: "paid", dataType: "numeric(12,2)" },
      { name: "remaining_debt", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "change", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "status", dataType: "enum(sale_status)", defaultValue: "'completed'" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "sale_lines",
    domain: "sales",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "sale_id", dataType: "uuid", fk: { table: "sales", onDelete: "CASCADE" } },
      { name: "item_id", dataType: "uuid", nullable: true, fk: { table: "items", onDelete: "SET NULL" } },
      { name: "item_unit_id", dataType: "uuid", nullable: true, fk: { table: "item_units", onDelete: "SET NULL" } },
      { name: "item_name", dataType: "varchar(255)" },
      { name: "unit_name", dataType: "varchar(32)", defaultValue: "'pcs'" },
      { name: "conversion_factor", dataType: "integer", defaultValue: "1" },
      { name: "unit_price", dataType: "numeric(12,2)" },
      { name: "unit_cost", dataType: "numeric(12,2)" },
      { name: "quantity", dataType: "integer" },
      { name: "base_quantity", dataType: "integer", defaultValue: "1" },
      { name: "discount_type", dataType: "varchar(16)", defaultValue: "'percent'" },
      { name: "discount_value", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "discount_amount", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "line_total", dataType: "numeric(12,2)" },
      { name: "line_profit", dataType: "numeric(12,2)" },
    ],
  },
  {
    name: "held_sales",
    domain: "sales",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "hold_code", dataType: "varchar(40)", unique: true },
      { name: "note", dataType: "text", nullable: true },
      { name: "customer_id", dataType: "uuid", nullable: true, fk: { table: "customers", onDelete: "SET NULL" } },
      { name: "employee_id", dataType: "uuid", fk: { table: "employees", onDelete: "RESTRICT" } },
      { name: "discount_percent", dataType: "numeric(5,2)", defaultValue: "0" },
      { name: "estimated_total", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "item_count", dataType: "integer", defaultValue: "0" },
      { name: "lines", dataType: "jsonb" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "customer_debt_ledger",
    domain: "sales",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "customer_id", dataType: "uuid", fk: { table: "customers", onDelete: "CASCADE" } },
      { name: "sale_id", dataType: "uuid", nullable: true, fk: { table: "sales", onDelete: "SET NULL" } },
      { name: "employee_id", dataType: "uuid", nullable: true, fk: { table: "employees", onDelete: "SET NULL" } },
      { name: "type", dataType: "enum(customer_debt_ledger_type)" },
      { name: "amount", dataType: "numeric(12,2)" },
      { name: "balance_before", dataType: "numeric(12,2)" },
      { name: "balance_after", dataType: "numeric(12,2)" },
      { name: "payment_method", dataType: "enum(sale_payment_method)", nullable: true, defaultValue: "'cash'" },
      { name: "note", dataType: "text", nullable: true },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },

  // Catalog & Units
  {
    name: "items",
    domain: "catalog",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "name", dataType: "varchar(255)" },
      { name: "upc", dataType: "varchar(64)", nullable: true, unique: true },
      { name: "category_full_path", dataType: "varchar(255)" },
      { name: "base_unit", dataType: "varchar(64)", defaultValue: "'pcs'" },
      { name: "cost_price", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "selling_price", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "quantity", dataType: "integer", nullable: true },
      { name: "low_stock_threshold", dataType: "integer", defaultValue: "5" },
      { name: "image_url", dataType: "text", nullable: true },
      { name: "is_kit", dataType: "boolean", defaultValue: "false" },
      { name: "needs_review", dataType: "boolean", defaultValue: "false" },
      { name: "notes", dataType: "text", nullable: true },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "item_units",
    domain: "catalog",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "item_id", dataType: "uuid", fk: { table: "items", onDelete: "CASCADE" } },
      { name: "unit_name", dataType: "varchar(64)" },
      { name: "conversion_factor", dataType: "integer", defaultValue: "1" },
      { name: "barcode", dataType: "varchar(64)", nullable: true, unique: true },
      { name: "cost_price", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "selling_price", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "is_base_unit", dataType: "boolean", defaultValue: "false" },
      { name: "is_default_sale", dataType: "boolean", defaultValue: "false" },
      { name: "is_default_receive", dataType: "boolean", defaultValue: "false" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
    indexes: [
      {
        name: "item_units_item_id_unit_name_unique",
        definition: "UNIQUE (item_id, unit_name)",
        isUnique: true,
      },
    ],
  },
  {
    name: "categories",
    domain: "catalog",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "name", dataType: "varchar(120)", unique: true },
      { name: "description", dataType: "text", nullable: true },
      { name: "is_active", dataType: "boolean", defaultValue: "true" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "units",
    domain: "catalog",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "name", dataType: "varchar(64)", unique: true },
      { name: "short_name", dataType: "varchar(32)", nullable: true },
      { name: "description", dataType: "text", nullable: true },
      { name: "default_conversion_factor", dataType: "integer", defaultValue: "1" },
      { name: "is_active", dataType: "boolean", defaultValue: "true" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "unit_presets",
    domain: "catalog",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "name", dataType: "varchar(120)", unique: true },
      { name: "category_name", dataType: "varchar(120)", nullable: true },
      { name: "brand_name", dataType: "varchar(120)", nullable: true },
      { name: "base_unit", dataType: "varchar(64)", nullable: true },
      { name: "description", dataType: "text", nullable: true },
      { name: "units", dataType: "jsonb" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },

  // Procurement & Suppliers
  {
    name: "suppliers",
    domain: "procurement",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "person_id", dataType: "serial" },
      { name: "company_name", dataType: "varchar(200)" },
      { name: "contact_name", dataType: "varchar(150)", nullable: true },
      { name: "email", dataType: "varchar(255)", nullable: true },
      { name: "phone_number", dataType: "varchar(32)", nullable: true },
      { name: "account_number", dataType: "varchar(64)", nullable: true },
      { name: "location", dataType: "varchar(120)", defaultValue: "'Phnom Penh'" },
      { name: "address", dataType: "text", nullable: true },
      { name: "balance", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "supplier_item_codes",
    domain: "procurement",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "supplier_id", dataType: "uuid", fk: { table: "suppliers", onDelete: "CASCADE" } },
      { name: "item_id", dataType: "uuid", fk: { table: "items", onDelete: "CASCADE" } },
      { name: "supplier_sku", dataType: "varchar(128)", nullable: true },
      { name: "supplier_item_name", dataType: "varchar(255)", nullable: true },
      { name: "last_cost_price", dataType: "numeric(12,2)", nullable: true },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
    indexes: [
      { name: "supplier_item_codes_supplier_idx", definition: "INDEX (supplier_id)" },
      { name: "supplier_item_codes_item_idx", definition: "INDEX (item_id)" },
      { name: "supplier_item_codes_sku_idx", definition: "INDEX (supplier_id, supplier_sku)" },
    ],
  },
  {
    name: "receivings",
    domain: "procurement",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "po_number", dataType: "varchar(64)" },
      { name: "mode", dataType: "enum(receiving_mode)", defaultValue: "'receive'" },
      { name: "supplier_id", dataType: "uuid", fk: { table: "suppliers", onDelete: "RESTRICT" } },
      { name: "employee_id", dataType: "uuid", fk: { table: "employees", onDelete: "RESTRICT" } },
      { name: "location", dataType: "varchar(120)", defaultValue: "'Phnom Penh'" },
      { name: "payment_type", dataType: "enum(receiving_payment_type)", defaultValue: "'cash'" },
      { name: "notes", dataType: "text", nullable: true },
      { name: "total_units", dataType: "integer", defaultValue: "0" },
      { name: "total_cost", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "receiving_lines",
    domain: "procurement",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "receiving_id", dataType: "uuid", fk: { table: "receivings", onDelete: "CASCADE" } },
      { name: "item_id", dataType: "uuid", nullable: true, fk: { table: "items", onDelete: "SET NULL" } },
      { name: "item_unit_id", dataType: "uuid", nullable: true, fk: { table: "item_units", onDelete: "SET NULL" } },
      { name: "item_name", dataType: "varchar(255)" },
      { name: "unit_name", dataType: "varchar(64)", defaultValue: "'pcs'" },
      { name: "source_line_no", dataType: "varchar(32)", nullable: true },
      { name: "conversion_factor", dataType: "integer", defaultValue: "1" },
      { name: "upc", dataType: "varchar(64)", nullable: true },
      { name: "unit_cost", dataType: "numeric(12,2)" },
      { name: "quantity", dataType: "integer" },
      { name: "base_quantity", dataType: "integer", defaultValue: "1" },
      { name: "line_total", dataType: "numeric(12,2)" },
    ],
  },

  // Auth, RBAC & System
  {
    name: "employees",
    domain: "system",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "person_id", dataType: "serial" },
      { name: "name", dataType: "varchar(150)" },
      { name: "username", dataType: "varchar(80)", unique: true },
      { name: "email", dataType: "varchar(255)", nullable: true, unique: true },
      { name: "phone_number", dataType: "varchar(32)", nullable: true },
      { name: "password_hash", dataType: "varchar(255)" },
      { name: "role", dataType: "enum(employee_role)", defaultValue: "'cashier'" },
      { name: "location", dataType: "varchar(120)", defaultValue: "'Phnom Penh'" },
      { name: "avatar_url", dataType: "text", nullable: true },
      { name: "brand_name", dataType: "varchar(150)", nullable: true },
      { name: "brand_subtitle", dataType: "varchar(150)", nullable: true },
      { name: "brand_logo_url", dataType: "text", nullable: true },
      { name: "active", dataType: "boolean", defaultValue: "true" },
      { name: "permissions", dataType: "jsonb", defaultValue: "'[]'" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "refresh_tokens",
    domain: "system",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "employee_id", dataType: "uuid", fk: { table: "employees", onDelete: "CASCADE" } },
      { name: "token_hash", dataType: "varchar(128)", unique: true },
      { name: "expires_at", dataType: "timestamptz" },
      { name: "revoked_at", dataType: "timestamptz", nullable: true },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "role_permissions",
    domain: "system",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "role", dataType: "enum(employee_role)" },
      { name: "module", dataType: "varchar(64)" },
      { name: "can_create", dataType: "boolean", defaultValue: "false" },
      { name: "can_view", dataType: "boolean", defaultValue: "false" },
      { name: "can_edit", dataType: "boolean", defaultValue: "false" },
      { name: "can_delete", dataType: "boolean", defaultValue: "false" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
    indexes: [
      {
        name: "role_permissions_role_module_idx",
        definition: "UNIQUE INDEX (role, module)",
        isUnique: true,
      },
    ],
  },
  {
    name: "audit_logs",
    domain: "system",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "actor_id", dataType: "uuid", nullable: true, fk: { table: "employees", onDelete: "SET NULL" } },
      { name: "actor_name", dataType: "varchar(160)", nullable: true },
      { name: "action", dataType: "varchar(80)" },
      { name: "entity_type", dataType: "varchar(60)" },
      { name: "entity_id", dataType: "varchar(80)", nullable: true },
      { name: "summary", dataType: "text", nullable: true },
      { name: "before", dataType: "jsonb", nullable: true },
      { name: "after", dataType: "jsonb", nullable: true },
      { name: "ip_address", dataType: "varchar(64)", nullable: true },
      { name: "request_id", dataType: "varchar(128)", nullable: true },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
    indexes: [
      { name: "audit_logs_created_at_idx", definition: "INDEX (created_at)" },
      { name: "audit_logs_actor_id_idx", definition: "INDEX (actor_id)" },
      { name: "audit_logs_action_idx", definition: "INDEX (action)" },
      { name: "audit_logs_entity_type_idx", definition: "INDEX (entity_type)" },
    ],
  },
  {
    name: "store_settings",
    domain: "system",
    columns: [
      { name: "id", dataType: "varchar(32)", pk: true, defaultValue: "'default'" },
      { name: "store_name", dataType: "varchar(150)", defaultValue: "'POS System'" },
      { name: "store_subtitle", dataType: "varchar(150)", defaultValue: "'SMALL Operation'" },
      { name: "locale", dataType: "enum(store_locale)", defaultValue: "'km'" },
      { name: "khmer_font", dataType: "enum(khmer_font)", defaultValue: "'kantumruy-pro'" },
      { name: "english_font", dataType: "enum(english_font)", defaultValue: "'google-sans'" },
      { name: "khr_rate", dataType: "integer", defaultValue: "4100" },
      { name: "seller_menu_config", dataType: "jsonb", nullable: true },
      { name: "invoice_config", dataType: "jsonb", nullable: true },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },

  // Legacy tables
  {
    name: "users",
    domain: "legacy",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "name", dataType: "varchar(120)" },
      { name: "email", dataType: "varchar(255)", unique: true },
      { name: "password_hash", dataType: "varchar(255)" },
      { name: "role", dataType: "enum(user_role)", defaultValue: "'CASHIER'" },
      { name: "is_active", dataType: "boolean", defaultValue: "true" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "products",
    domain: "legacy",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "category_id", dataType: "uuid", nullable: true, fk: { table: "categories", onDelete: "SET NULL" } },
      { name: "name", dataType: "varchar(180)" },
      { name: "sku", dataType: "varchar(64)", unique: true },
      { name: "barcode", dataType: "varchar(64)", nullable: true, unique: true },
      { name: "description", dataType: "text", nullable: true },
      { name: "price", dataType: "numeric(12,2)" },
      { name: "cost", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "stock_quantity", dataType: "integer", defaultValue: "0" },
      { name: "low_stock_threshold", dataType: "integer", defaultValue: "5" },
      { name: "is_active", dataType: "boolean", defaultValue: "true" },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "inventory_movements",
    domain: "legacy",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "product_id", dataType: "uuid", fk: { table: "products", onDelete: "CASCADE" } },
      { name: "user_id", dataType: "uuid", nullable: true, fk: { table: "users", onDelete: "SET NULL" } },
      { name: "type", dataType: "enum(inventory_movement_type)" },
      { name: "quantity_change", dataType: "integer" },
      { name: "previous_quantity", dataType: "integer" },
      { name: "new_quantity", dataType: "integer" },
      { name: "reason", dataType: "text", nullable: true },
      { name: "reference_id", dataType: "uuid", nullable: true },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "orders",
    domain: "legacy",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "order_number", dataType: "varchar(40)", unique: true },
      { name: "customer_id", dataType: "uuid", nullable: true, fk: { table: "customers", onDelete: "SET NULL" } },
      { name: "cashier_id", dataType: "uuid", fk: { table: "users", onDelete: "RESTRICT" } },
      { name: "status", dataType: "enum(order_status)", defaultValue: "'COMPLETED'" },
      { name: "payment_method", dataType: "enum(payment_method)", defaultValue: "'CASH'" },
      { name: "subtotal", dataType: "numeric(12,2)" },
      { name: "tax_amount", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "discount_amount", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "total_amount", dataType: "numeric(12,2)" },
      { name: "amount_paid", dataType: "numeric(12,2)" },
      { name: "change_amount", dataType: "numeric(12,2)", defaultValue: "0.00" },
      { name: "notes", dataType: "text", nullable: true },
      { name: "created_at", dataType: "timestamptz", defaultValue: "now()" },
      { name: "updated_at", dataType: "timestamptz", defaultValue: "now()" },
    ],
  },
  {
    name: "order_items",
    domain: "legacy",
    columns: [
      { name: "id", dataType: "uuid", pk: true, defaultValue: "gen_random_uuid()" },
      { name: "order_id", dataType: "uuid", fk: { table: "orders", onDelete: "CASCADE" } },
      { name: "product_id", dataType: "uuid", fk: { table: "products", onDelete: "RESTRICT" } },
      { name: "product_name", dataType: "varchar(180)" },
      { name: "unit_price", dataType: "numeric(12,2)" },
      { name: "quantity", dataType: "integer" },
      { name: "line_total", dataType: "numeric(12,2)" },
    ],
  },
]

const STATIC_ENUMS: DbEnumSchema[] = [
  { name: "employee_role", values: ["admin", "manager", "cashier", "inventory"] },
  { name: "sale_payment_method", values: ["cash", "khqr", "card"] },
  { name: "sale_status", values: ["completed", "refunded"] },
  { name: "customer_debt_ledger_type", values: ["sale_credit", "repayment", "refund", "adjustment"] },
  { name: "receiving_mode", values: ["receive", "return"] },
  { name: "receiving_payment_type", values: ["cash", "bank", "credit"] },
  { name: "store_locale", values: ["km", "en"] },
  { name: "khmer_font", values: ["kantumruy-pro", "koulen"] },
  { name: "english_font", values: ["google-sans", "inter"] },
  { name: "user_role", values: ["ADMIN", "MANAGER", "CASHIER"] },
  { name: "order_status", values: ["COMPLETED", "VOIDED", "REFUNDED"] },
  { name: "payment_method", values: ["CASH", "CARD", "QR", "TRANSFER"] },
  { name: "inventory_movement_type", values: ["RESTOCK", "SALE", "ADJUSTMENT", "RETURN", "VOID"] },
]

export function buildStaticDatabaseSchema(): DatabaseSchemaResponse {
  const relationships: DbRelationshipSchema[] = []
  const tables: DbTableSchema[] = RAW_TABLES.map((t) => {
    const columns: DbColumnSchema[] = t.columns.map((c) => {
      const constraintName = c.fk
        ? `${t.name}_${c.name}_${c.fk.table}_${c.fk.column ?? "id"}_fk`
        : undefined
      if (c.fk && constraintName) {
        relationships.push({
          id: `${t.name}.${c.name}->${c.fk.table}.${c.fk.column ?? "id"}`,
          constraintName,
          sourceTable: t.name,
          sourceColumn: c.name,
          targetTable: c.fk.table,
          targetColumn: c.fk.column ?? "id",
          onDelete: c.fk.onDelete ?? "NO ACTION",
          onUpdate: "NO ACTION",
          nullable: Boolean(c.nullable),
        })
      }
      return {
        name: c.name,
        dataType: c.dataType,
        udtName: c.dataType,
        nullable: Boolean(c.nullable),
        defaultValue: c.defaultValue ?? null,
        isPrimaryKey: Boolean(c.pk),
        isUnique: Boolean(c.unique),
        isForeignKey: Boolean(c.fk),
        ...(c.fk && constraintName
          ? {
              references: {
                table: c.fk.table,
                column: c.fk.column ?? "id",
                onDelete: c.fk.onDelete ?? "NO ACTION",
                onUpdate: "NO ACTION",
                constraintName,
              },
            }
          : {}),
      }
    })

    const indexes: DbIndexSchema[] = [
      {
        name: `${t.name}_pkey`,
        definition: `PRIMARY KEY (${columns.find((c) => c.isPrimaryKey)?.name ?? "id"})`,
        isUnique: true,
        isPrimary: true,
      },
      ...(t.indexes ?? []).map((idx) => ({
        name: idx.name,
        definition: idx.definition,
        isUnique: Boolean(idx.isUnique),
        isPrimary: false,
      })),
    ]

    return {
      name: t.name,
      domain: t.domain,
      rowCount: 0,
      columns,
      indexes,
    }
  })

  return {
    generatedAt: new Date().toISOString(),
    source: "snapshot",
    databaseName: "pos_api (drizzle)",
    tableCount: tables.length,
    relationshipCount: relationships.length,
    columnCount: tables.reduce((s, t) => s + t.columns.length, 0),
    enumCount: STATIC_ENUMS.length,
    totalRows: 0,
    tables,
    relationships,
    enums: STATIC_ENUMS,
  }
}
