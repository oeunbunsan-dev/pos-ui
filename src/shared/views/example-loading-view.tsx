"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLoadingStore } from "@/src/shared/stores/use-loading-store"

interface LogEntry {
  id: number
  timestamp: string
  text: string
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export default function ExampleLoadingView() {
  const { isLoading, loadingCount, message, startLoading, dimissLoading } =
    useLoadingStore()

  const [customMessage, setCustomMessage] = React.useState(
    "Processing POS transaction..."
  )
  const [durationMs, setDurationMs] = React.useState(2000)
  const [logs, setLogs] = React.useState<LogEntry[]>([])
  const logIdRef = React.useRef(1)

  const appendLog = React.useCallback((text: string) => {
    const timestamp = new Date().toLocaleTimeString()
    setLogs((prev) => [
      { id: logIdRef.current++, timestamp, text },
      ...prev.slice(0, 14),
    ])
  }, [])

  const handleBasicSimulation = async () => {
    appendLog("startLoading() — 1.5s default loader")
    startLoading()
    try {
      await sleep(1500)
    } finally {
      dimissLoading()
      appendLog("dimissLoading() — completed")
    }
  }

  const handleCustomMessageSimulation = async () => {
    const ms = Math.max(300, Math.min(10000, Number(durationMs) || 2000))
    const msg = customMessage.trim() || undefined
    appendLog(`startLoading(${msg ? `"${msg}"` : ""}) — ${ms}ms`)
    startLoading(msg)
    try {
      await sleep(ms)
    } finally {
      dimissLoading()
      appendLog("dimissLoading() — completed")
    }
  }

  const handleConcurrentSimulation = async () => {
    appendLog("Starting 3 overlapping requests (1s, 2s, 3s)...")

    const tasks = [
      { label: "Syncing inventory", ms: 1000 },
      { label: "Loading orders", ms: 2000 },
      { label: "Finalizing report", ms: 3000 },
    ]

    await Promise.all(
      tasks.map(async (task) => {
        startLoading(task.label)
        appendLog(`startLoading("${task.label}")`)
        try {
          await sleep(task.ms)
        } finally {
          dimissLoading()
          appendLog(`dimissLoading() — finished "${task.label}"`)
        }
      })
    )

    appendLog("All 3 concurrent requests finished.")
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          useLoadingStore Example
        </h1>
        <p className="text-sm text-muted-foreground">
          Simulates global loading state powered by Zustand (
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
            const &#123; startLoading, dimissLoading &#125; = useLoadingStore()
          </code>
          ).
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Store State</CardTitle>
          <CardDescription>
            Live snapshot from <code>useLoadingStore</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">isLoading:</span>
            <Badge variant={isLoading ? "default" : "secondary"}>
              {String(isLoading)}
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">loadingCount:</span>
            <Badge variant="outline">{loadingCount}</Badge>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">message:</span>
            <Badge variant="outline">{message ?? "null"}</Badge>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Simulations</CardTitle>
          <CardDescription>
            Trigger global loading overlays with single, custom, or concurrent
            async tasks.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="flex flex-wrap gap-2">
            <Button onClick={handleBasicSimulation}>
              Simulate Default (1.5s)
            </Button>
            <Button variant="secondary" onClick={handleConcurrentSimulation}>
              Simulate 3 Concurrent Requests
            </Button>
          </div>

          <div className="grid gap-4 rounded-lg border p-4 sm:grid-cols-[1fr_140px_auto] sm:items-end">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="loading-message">Custom Message</Label>
              <Input
                id="loading-message"
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                placeholder="Loading..."
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="loading-duration">Duration (ms)</Label>
              <Input
                id="loading-duration"
                type="number"
                min={300}
                max={10000}
                step={250}
                value={durationMs}
                onChange={(e) => setDurationMs(Number(e.target.value))}
              />
            </div>

            <Button variant="outline" onClick={handleCustomMessageSimulation}>
              Run Custom
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Activity Log</CardTitle>
            <CardDescription>
              Recent calls to <code>startLoading</code> and{" "}
              <code>dimissLoading</code>
            </CardDescription>
          </div>
          {logs.length > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setLogs([])}>
              Clear
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Click any simulation button above to see store events.
            </p>
          ) : (
            <ul className="flex flex-col gap-1.5 font-mono text-xs">
              {logs.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center gap-2 rounded-md bg-muted/50 px-2.5 py-1.5"
                >
                  <span className="shrink-0 text-muted-foreground">
                    [{entry.timestamp}]
                  </span>
                  <span>{entry.text}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </main>
  )
}
