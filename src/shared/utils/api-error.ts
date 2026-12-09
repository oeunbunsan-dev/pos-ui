export interface ApiErrorPayload {
  message?: string
  error?: string
  status?: number
  statusCode?: number
  requestId?: string
  details?: unknown
}

export function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  return typeof value === "object" && value !== null
}

export function getApiErrorStatus(error: unknown): number | undefined {
  if (!isApiErrorPayload(error)) return undefined
  if (typeof error.status === "number") return error.status
  if (typeof error.statusCode === "number") return error.statusCode
  return undefined
}

export function getApiErrorRequestId(error: unknown): string | undefined {
  if (!isApiErrorPayload(error)) return undefined
  if (typeof error.requestId === "string" && error.requestId.trim()) {
    return error.requestId.trim()
  }
  return undefined
}

export function getApiErrorMessage(
  error: unknown,
  fallback = "An unexpected error occurred.",
): string {
  if (typeof error === "string" && error.trim()) {
    return error.trim()
  }

  if (error instanceof Error && error.message.trim()) {
    return error.message.trim()
  }

  if (isApiErrorPayload(error)) {
    if (typeof error.message === "string" && error.message.trim()) {
      return error.message.trim()
    }
    if (typeof error.error === "string" && error.error.trim()) {
      return error.error.trim()
    }
  }

  return fallback
}

/**
 * Formats an API error message and appends a short Reference ID (`Ref: <id>`)
 * for 5xx or unexpected errors when `X-Request-Id` was returned by pos-api.
 */
export function formatApiError(
  error: unknown,
  fallback = "An unexpected error occurred.",
): string {
  const message = getApiErrorMessage(error, fallback)
  const requestId = getApiErrorRequestId(error)
  const status = getApiErrorStatus(error)

  if (!requestId) {
    return message
  }

  const shouldShowRef = status === undefined || status >= 500
  if (!shouldShowRef || message.includes(requestId)) {
    return message
  }

  const trimmed = message.replace(/\.+$/, "")
  return `${trimmed}. Ref: ${requestId}`
}
