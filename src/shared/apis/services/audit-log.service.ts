import { apiInstance } from "../core"

export type AuditEntityType =
  | "sale"
  | "item"
  | "receiving"
  | "employee"
  | "settings"
  | "auth"
  | "customer"
  | "supplier"
  | "category"
  | string

export interface AuditLogApiRecord {
  id: string
  createdAt: string
  actorId?: string | null
  actorName?: string | null
  actorEmail?: string | null
  actorRole?: string | null
  action: string
  entityType?: AuditEntityType | null
  entityId?: string | null
  summary?: string | null
  ipAddress?: string | null
  ip?: string | null
  userAgent?: string | null
  requestId?: string | null
  before?: Record<string, unknown> | null
  after?: Record<string, unknown> | null
  metadata?: Record<string, unknown> | null
}

export interface AuditLogListParams {
  search?: string
  entityType?: string
  action?: string
  actorId?: string
  from?: string
  to?: string
  page?: number
  limit?: number
}

export interface AuditLogListResponse {
  data: AuditLogApiRecord[]
  meta: {
    total: number
    page: number
    limit: number
    totalPages: number
  }
}

export interface AuditActorOption {
  id: string
  name: string
  role?: string
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
  return null
}

function normalizeAuditLog(raw: unknown): AuditLogApiRecord {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >

  const createdAt =
    typeof rec.createdAt === "string"
      ? rec.createdAt
      : typeof rec.timestamp === "string"
        ? rec.timestamp
        : new Date().toISOString()

  const ipAddress =
    typeof rec.ipAddress === "string"
      ? rec.ipAddress
      : typeof rec.ip === "string"
        ? rec.ip
        : null

  const changesObj = asRecord(rec.changes)
  const before =
    asRecord(rec.before) ??
    asRecord(rec.oldValues) ??
    asRecord(rec.previousData) ??
    asRecord(changesObj?.before) ??
    null

  const after =
    asRecord(rec.after) ??
    asRecord(rec.newValues) ??
    asRecord(rec.newData) ??
    asRecord(changesObj?.after) ??
    null

  return {
    id: String(rec.id ?? ""),
    createdAt,
    actorId: typeof rec.actorId === "string" ? rec.actorId : null,
    actorName: typeof rec.actorName === "string" ? rec.actorName : null,
    actorEmail: typeof rec.actorEmail === "string" ? rec.actorEmail : null,
    actorRole: typeof rec.actorRole === "string" ? rec.actorRole : null,
    action: typeof rec.action === "string" ? rec.action : "unknown",
    entityType:
      typeof rec.entityType === "string" ? rec.entityType : null,
    entityId:
      typeof rec.entityId === "string" || typeof rec.entityId === "number"
        ? String(rec.entityId)
        : null,
    summary: typeof rec.summary === "string" ? rec.summary : null,
    ipAddress,
    ip: ipAddress,
    userAgent: typeof rec.userAgent === "string" ? rec.userAgent : null,
    requestId: typeof rec.requestId === "string" ? rec.requestId : null,
    before,
    after,
    metadata: asRecord(rec.metadata),
  }
}

class AuditLogService {
  listAuditLogs = async (
    params: AuditLogListParams = {},
  ): Promise<AuditLogListResponse> => {
    const cleanParams: Record<string, string | number> = {}
    if (params.search?.trim()) cleanParams.search = params.search.trim()
    if (params.entityType?.trim()) cleanParams.entityType = params.entityType
    if (params.action?.trim()) cleanParams.action = params.action
    if (params.actorId?.trim()) cleanParams.actorId = params.actorId
    if (params.from?.trim()) cleanParams.from = params.from
    if (params.to?.trim()) cleanParams.to = params.to
    if (params.page) cleanParams.page = params.page
    if (params.limit) cleanParams.limit = params.limit

    const res = await apiInstance.get<unknown>("/audit-logs", {
      params: cleanParams,
    })

    const payload = res.data as Record<string, unknown> | unknown[]
    const rawList = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : []

    const data = rawList.map(normalizeAuditLog)

    const rawMeta =
      !Array.isArray(payload) && payload?.meta && typeof payload.meta === "object"
        ? (payload.meta as Record<string, unknown>)
        : {}

    const limit =
      typeof rawMeta.limit === "number" ? rawMeta.limit : (params.limit ?? 20)
    const total =
      typeof rawMeta.total === "number" ? rawMeta.total : data.length
    const page =
      typeof rawMeta.page === "number" ? rawMeta.page : (params.page ?? 1)
    const totalPages =
      typeof rawMeta.totalPages === "number"
        ? rawMeta.totalPages
        : Math.max(1, Math.ceil(total / Math.max(1, limit)))

    return {
      data,
      meta: { total, page, limit, totalPages },
    }
  }

  getAuditLogById = async (id: string): Promise<AuditLogApiRecord> => {
    const res = await apiInstance.get<unknown>(`/audit-logs/${id}`)
    const payload = res.data as Record<string, unknown>
    const record =
      payload && typeof payload === "object" && "data" in payload && payload.data
        ? payload.data
        : payload
    return normalizeAuditLog(record)
  }

  listActors = async (): Promise<AuditActorOption[]> => {
    try {
      const res = await apiInstance.get<unknown>("/employees", {
        params: { page: 1, limit: 100 },
      })
      const payload = res.data as Record<string, unknown> | unknown[]
      const rawList = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : []

      return rawList
        .map((entry): AuditActorOption | null => {
          if (!entry || typeof entry !== "object") return null
          const rec = entry as Record<string, unknown>
          const id =
            typeof rec.id === "string" || typeof rec.id === "number"
              ? String(rec.id)
              : ""
          const name =
            typeof rec.name === "string" && rec.name.trim()
              ? rec.name.trim()
              : typeof rec.username === "string" && rec.username.trim()
                ? rec.username.trim()
                : typeof rec.email === "string"
                  ? rec.email
                  : ""
          if (!id || !name) return null
          return {
            id,
            name,
            role: typeof rec.role === "string" ? rec.role : undefined,
          }
        })
        .filter((item): item is AuditActorOption => item !== null)
    } catch {
      return []
    }
  }
}

export const auditLogService = new AuditLogService()
