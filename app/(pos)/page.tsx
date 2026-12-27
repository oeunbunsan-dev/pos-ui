"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { roleService } from "@/src/shared/apis/services/role.service"
import {
  getSellerDefaultHref,
  SELLER_MENU_STORAGE_KEY,
} from "@/src/shared/features/roles/views/seller-menu-config-view"
import tokenStorage, { isAdminToken } from "@/src/shared/utils/token"

export default function IndexPage() {
  const router = useRouter()

  React.useEffect(() => {
    let active = true

    const resolveLandingRoute = async () => {
      const token = await tokenStorage.getAccessToken()
      if (!active) return

      if (!token || isAdminToken(token)) {
        router.replace("/dashboard")
        return
      }

      try {
        const sellerMenu = await roleService.getSellerMenu()
        if (!active) return
        try {
          window.localStorage.setItem(
            SELLER_MENU_STORAGE_KEY,
            JSON.stringify(sellerMenu.items),
          )
        } catch {
          // Ignore storage quota errors
        }
        router.replace(
          getSellerDefaultHref(sellerMenu.items, sellerMenu.defaultItemId),
        )
      } catch {
        if (active) {
          router.replace("/dashboard")
        }
      }
    }

    void resolveLandingRoute()
    return () => {
      active = false
    }
  }, [router])

  return null
}
