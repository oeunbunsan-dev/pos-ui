"use client"

import { Spinner } from "@/components/ui/spinner"
import { useLoadingStore } from "@/src/shared/stores/use-loading-store"

export function GlobalLoading() {
  const isLoading = useLoadingStore((state) => state.isLoading)
  const message = useLoadingStore((state) => state.message)

  if (!isLoading) return null

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/60 backdrop-blur-xs"
    >
      <div className="flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-5 text-card-foreground shadow-lg">
        <Spinner className="size-7 text-primary" />
        <p className="text-sm font-medium text-muted-foreground">
          {message ?? "Loading..."}
        </p>
      </div>
    </div>
  )
}
