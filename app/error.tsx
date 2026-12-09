"use client"

import * as React from "react"

import { PosErrorFallback } from "@/src/shared/components/customs/error-boundary"
import { devLog } from "@/src/shared/utils/logger"

export default function AppError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  React.useEffect(() => {
    devLog.error("Route error boundary caught:", error)
  }, [error])

  return <PosErrorFallback error={error} onReset={() => retry()} />
}
