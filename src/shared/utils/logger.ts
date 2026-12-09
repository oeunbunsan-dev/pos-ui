const isDev = process.env.NODE_ENV !== "production"

/**
 * Lightweight dev-only console wrapper so production browsers stay clean
 * and never leak JWTs or sensitive customer/employee payloads.
 */
export const devLog = {
  debug: (...args: unknown[]) => {
    if (isDev) {
      console.debug("[POS]", ...args)
    }
  },
  info: (...args: unknown[]) => {
    if (isDev) {
      console.info("[POS]", ...args)
    }
  },
  warn: (...args: unknown[]) => {
    if (isDev) {
      console.warn("[POS]", ...args)
    }
  },
  error: (...args: unknown[]) => {
    if (isDev) {
      console.error("[POS]", ...args)
    }
  },
}
