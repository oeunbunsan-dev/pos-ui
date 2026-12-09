"use client"

import * as React from "react"

import { devLog } from "@/src/shared/utils/logger"

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  React.useEffect(() => {
    devLog.error("Global error boundary caught:", error)
  }, [error])

  const isDev = process.env.NODE_ENV !== "production"
  const devMessage =
    isDev && error instanceof Error ? error.message : undefined

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily:
            "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          backgroundColor: "#f8fafc",
          color: "#0f172a",
          padding: "24px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "420px",
            backgroundColor: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "16px",
            padding: "32px",
            textAlign: "center",
            boxShadow: "0 1px 3px rgba(15, 23, 42, 0.08)",
          }}
        >
          <h1
            style={{
              margin: "0 0 8px",
              fontSize: "20px",
              fontWeight: 600,
            }}
          >
            Something went wrong
          </h1>
          <p
            style={{
              margin: "0 0 20px",
              fontSize: "14px",
              lineHeight: 1.5,
              color: "#475569",
            }}
          >
            An unexpected display error occurred in the POS register. Reload to
            recover safely.
          </p>
          {devMessage && (
            <pre
              style={{
                margin: "0 0 20px",
                padding: "10px",
                borderRadius: "8px",
                backgroundColor: "#f1f5f9",
                color: "#be123c",
                fontSize: "12px",
                textAlign: "left",
                overflowX: "auto",
              }}
            >
              {devMessage}
            </pre>
          )}
          <div
            style={{
              display: "flex",
              gap: "10px",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={() => retry()}
              style={{
                padding: "9px 16px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                backgroundColor: "#ffffff",
                color: "#0f172a",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                padding: "9px 16px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#2563eb",
                color: "#ffffff",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Reload Register
            </button>
          </div>
        </div>
      </body>
    </html>
  )
}
