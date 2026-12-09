export const AUDIT_ENTITY_TYPES = [
  "sale",
  "item",
  "receiving",
  "employee",
  "settings",
  "auth",
  "customer",
  "supplier",
  "category",
] as const

export const AUDIT_ACTION_KEYS = [
  "sale.create",
  "sale.refund",
  "item.create",
  "item.update",
  "item.delete",
  "item.bulk_delete",
  "receiving.create",
  "receiving.return",
  "employee.create",
  "employee.update",
  "employee.delete",
  "employee.status_update",
  "settings.update",
  "auth.login",
  "auth.login_failed",
  "auth.logout",
  "customer.create",
  "customer.update",
  "customer.delete",
  "supplier.create",
  "supplier.update",
  "supplier.delete",
] as const

export type ActionTone = "danger" | "warning" | "success" | "neutral"

export function getActionTone(action: string): ActionTone {
  const normalized = action.toLowerCase()
  if (
    normalized.includes("refund") ||
    normalized.includes("delete") ||
    normalized.includes("void") ||
    normalized.includes("failed") ||
    normalized.includes("return") ||
    normalized.includes("remove")
  ) {
    return "danger"
  }

  if (
    normalized.includes("update") ||
    normalized.includes("edit") ||
    normalized.includes("status") ||
    normalized.includes("adjust") ||
    normalized.includes("change")
  ) {
    return "warning"
  }

  if (
    normalized.includes("create") ||
    normalized.includes("register") ||
    normalized.includes("login") ||
    normalized.includes("receive")
  ) {
    return "success"
  }

  return "neutral"
}

export const ACTION_BADGE_STYLES: Record<ActionTone, string> = {
  danger:
    "bg-rose-500/10 text-rose-700 ring-1 ring-rose-500/25 dark:text-rose-300",
  warning:
    "bg-amber-500/10 text-amber-700 ring-1 ring-amber-500/25 dark:text-amber-300",
  success:
    "bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300",
  neutral:
    "bg-slate-500/10 text-slate-700 ring-1 ring-slate-500/25 dark:text-slate-300",
}

export function formatAuditTimestamp(iso: string, locale: "km" | "en"): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return iso
  }

  return date.toLocaleString(locale === "km" ? "km-KH" : "en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  })
}

export function humanizeFieldKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

const CURRENCY_FIELD_PATTERN =
  /(price|cost|total|subtotal|amount|paid|change|balance)$/i

export function formatDiffValue(
  key: string,
  value: unknown,
  emptyLabel = "—",
): string {
  if (value === null || value === undefined || value === "") {
    return emptyLabel
  }

  if (typeof value === "boolean") {
    return value ? "true" : "false"
  }

  if (typeof value === "number") {
    if (CURRENCY_FIELD_PATTERN.test(key) && !key.toLowerCase().includes("khr")) {
      return `$${value.toFixed(2)}`
    }
    return String(value)
  }

  if (typeof value === "string") {
    const trimmed = value.trim()
    if (
      CURRENCY_FIELD_PATTERN.test(key) &&
      !key.toLowerCase().includes("khr") &&
      trimmed !== "" &&
      !Number.isNaN(Number(trimmed))
    ) {
      return `$${Number(trimmed).toFixed(2)}`
    }
    return trimmed
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return "[]"
    const allPrimitive = value.every(
      (item) =>
        typeof item === "string" ||
        typeof item === "number" ||
        typeof item === "boolean",
    )
    if (allPrimitive) {
      return value.map(String).join(", ")
    }
    return JSON.stringify(value)
  }

  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

export interface AuditDiffRow {
  key: string
  label: string
  before: unknown
  after: unknown
  changed: boolean
}

export function computeAuditDiff(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): AuditDiffRow[] {
  const beforeObj = before ?? {}
  const afterObj = after ?? {}
  const keys = Array.from(
    new Set([...Object.keys(beforeObj), ...Object.keys(afterObj)]),
  )

  const rows: AuditDiffRow[] = keys.map((key) => {
    const prevVal = beforeObj[key]
    const nextVal = afterObj[key]
    const changed = JSON.stringify(prevVal) !== JSON.stringify(nextVal)
    return {
      key,
      label: humanizeFieldKey(key),
      before: prevVal,
      after: nextVal,
      changed,
    }
  })

  // Surface changed fields first so store owners immediately spot edits
  return rows.sort((a, b) => Number(b.changed) - Number(a.changed))
}
