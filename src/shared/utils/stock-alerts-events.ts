export const STOCK_ALERTS_UPDATED_EVENT = "pos-stock-alerts-updated"
const STOCK_ALERTS_CHANNEL_NAME = "ekran-pos-stock-alerts"

export function notifyStockAlertsUpdated(): void {
  if (typeof window === "undefined") {
    return
  }

  window.dispatchEvent(new Event(STOCK_ALERTS_UPDATED_EVENT))

  if (typeof BroadcastChannel !== "undefined") {
    try {
      const channel = new BroadcastChannel(STOCK_ALERTS_CHANNEL_NAME)
      channel.postMessage({ type: STOCK_ALERTS_UPDATED_EVENT })
      channel.close()
    } catch {
      // Ignore BroadcastChannel errors in restricted contexts
    }
  }
}

export function subscribeStockAlertsUpdated(onUpdate: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {}
  }

  window.addEventListener(STOCK_ALERTS_UPDATED_EVENT, onUpdate)

  let channel: BroadcastChannel | null = null
  if (typeof BroadcastChannel !== "undefined") {
    try {
      channel = new BroadcastChannel(STOCK_ALERTS_CHANNEL_NAME)
      channel.onmessage = () => {
        onUpdate()
      }
    } catch {
      channel = null
    }
  }

  return () => {
    window.removeEventListener(STOCK_ALERTS_UPDATED_EVENT, onUpdate)
    if (channel) {
      channel.close()
    }
  }
}
