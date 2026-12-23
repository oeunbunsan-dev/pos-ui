"use client"

import { Store } from "lucide-react"

import LoginView from "@/src/shared/features/auth/views/login-view"

export function AuthView() {
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-muted/30 px-4 py-10">
      <img
        src="/images/sidebar-flower.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 z-0 w-48 select-none opacity-45 sm:w-64 md:w-72 dark:opacity-25"
      />
      <img
        src="/images/sidebar-flower.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 z-0 w-48 -scale-x-100 select-none opacity-45 sm:w-64 md:w-72 dark:opacity-25"
      />

      <div className="relative z-10 mb-6 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-sky-600 text-white shadow-sm ring-1 ring-blue-500/20">
          <Store className="size-5" />
        </div>
        <div className="leading-tight">
          <p className="text-base font-semibold tracking-tight text-foreground">
            POS System
          </p>
          <p className="text-xs text-muted-foreground">SMALL Operation</p>
        </div>
      </div>

      <div className="relative z-10 w-full max-w-md">
        <LoginView />
      </div>
    </div>
  )
}

export default AuthView
