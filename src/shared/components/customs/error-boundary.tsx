"use client"

import * as React from "react"
import { AlertTriangle, RotateCcw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAppSettings } from "@/src/shared/providers/app-settings-provider"
import { devLog } from "@/src/shared/utils/logger"

interface ErrorFallbackProps {
  error?: unknown
  onReset?: () => void
}

export function PosErrorFallback({ error, onReset }: ErrorFallbackProps) {
  const { t } = useAppSettings()
  const isDev = process.env.NODE_ENV !== "production"
  const devMessage =
    isDev && error instanceof Error ? error.message : undefined

  return (
    <div className="flex min-h-[60vh] w-full items-center justify-center p-6">
      <Card className="w-full max-w-md border shadow-sm">
        <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-600">
            <AlertTriangle className="size-6" />
          </div>

          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold tracking-tight text-foreground">
              {t.errorBoundary.title}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t.errorBoundary.description}
            </p>
            {devMessage && (
              <p className="mt-2 rounded-lg bg-muted p-2.5 text-left font-mono text-xs text-rose-600">
                {devMessage}
              </p>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            {onReset && (
              <Button type="button" variant="outline" onClick={onReset}>
                {t.errorBoundary.tryAgain}
              </Button>
            )}
            <Button
              type="button"
              onClick={() => window.location.reload()}
              className="gap-2"
            >
              <RotateCcw className="size-4" />
              <span>{t.errorBoundary.reloadRegister}</span>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

interface PosErrorBoundaryProps {
  children: React.ReactNode
}

interface PosErrorBoundaryState {
  hasError: boolean
  error: unknown
}

export class PosErrorBoundary extends React.Component<
  PosErrorBoundaryProps,
  PosErrorBoundaryState
> {
  constructor(props: PosErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: unknown): PosErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    devLog.error("POS UI ErrorBoundary caught error:", error, errorInfo)
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError) {
      return (
        <PosErrorFallback
          error={this.state.error}
          onReset={this.handleReset}
        />
      )
    }

    return this.props.children
  }
}
