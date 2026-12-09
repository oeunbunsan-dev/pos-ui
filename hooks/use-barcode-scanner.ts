"use client"

import * as React from "react"

export interface UseBarcodeScannerOptions {
  enabled?: boolean
  maxIntervalMs?: number
  minLength?: number
  autoSubmitMinLength?: number
  autoSubmitDelayMs?: number
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tagName = target.tagName
  if (
    tagName === "INPUT" ||
    tagName === "TEXTAREA" ||
    tagName === "SELECT"
  ) {
    return true
  }
  return target.isContentEditable
}

/**
 * Returns true if the string looks like a product barcode (e.g. UPC, EAN,
 * Code 128): at least 6 non-whitespace characters with at least 4 digits.
 * Prevents false positives when a cashier types product names like "Matcha".
 */
export function isLikelyBarcode(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed.length < 6 || /\s/.test(trimmed)) return false
  const digitCount = (trimmed.match(/\d/g) ?? []).length
  return digitCount >= 4
}

/**
 * Listens to global keydown and paste events for USB/Bluetooth handheld
 * barcode scanners and phone-to-PC scanner apps (e.g. Barcode to PC).
 * Buffers rapid keystrokes when not typing in a form field and invokes
 * `onScan(code)` on Enter/Tab, on single-line paste, or automatically after
 * a short idle delay when the scanner does not send an Enter suffix.
 */
export function useBarcodeScanner(
  onScan: (code: string) => void,
  options: UseBarcodeScannerOptions = {},
) {
  const {
    enabled = true,
    maxIntervalMs = 150,
    minLength = 3,
    autoSubmitMinLength = 6,
    autoSubmitDelayMs = 250,
  } = options
  const onScanRef = React.useRef(onScan)

  React.useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

  React.useEffect(() => {
    if (!enabled) return

    let buffer = ""
    let lastKeyTime = 0
    let idleTimer: ReturnType<typeof setTimeout> | null = null

    const clearBuffer = () => {
      buffer = ""
      lastKeyTime = 0
      if (idleTimer !== null) {
        clearTimeout(idleTimer)
        idleTimer = null
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return
      if (event.ctrlKey || event.metaKey || event.altKey) return

      const now = Date.now()

      if (event.key === "Enter" || event.key === "Tab") {
        const scanned = buffer.trim()
        const withinInterval =
          lastKeyTime > 0 &&
          now - lastKeyTime <= Math.max(300, maxIntervalMs * 3)
        clearBuffer()

        if (scanned.length >= minLength && withinInterval) {
          event.preventDefault()
          onScanRef.current(scanned)
        }
        return
      }

      if (event.key === "Escape") {
        clearBuffer()
        return
      }

      if (event.key.length === 1) {
        if (lastKeyTime > 0 && now - lastKeyTime > maxIntervalMs) {
          buffer = event.key
        } else {
          buffer += event.key
        }
        lastKeyTime = now

        if (idleTimer !== null) {
          clearTimeout(idleTimer)
        }
        idleTimer = setTimeout(() => {
          const scanned = buffer.trim()
          clearBuffer()
          if (scanned.length >= autoSubmitMinLength) {
            onScanRef.current(scanned)
          }
        }, autoSubmitDelayMs)
      }
    }

    const handlePaste = (event: ClipboardEvent) => {
      if (isEditableTarget(event.target)) return
      const text = event.clipboardData?.getData("text")?.trim() ?? ""
      if (text.length >= minLength && !text.includes("\n")) {
        event.preventDefault()
        clearBuffer()
        onScanRef.current(text)
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    document.addEventListener("paste", handlePaste)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("paste", handlePaste)
      clearBuffer()
    }
  }, [
    enabled,
    maxIntervalMs,
    minLength,
    autoSubmitMinLength,
    autoSubmitDelayMs,
  ])
}
