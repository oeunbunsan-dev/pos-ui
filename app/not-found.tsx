import type { Metadata } from "next"

import { NotFoundView } from "@/src/shared/components/customs/not-found-view"

export const metadata: Metadata = {
  title: "404 — Page Not Found | POS Dashboard",
  description: "This page could not be found.",
}

export default function NotFound() {
  return <NotFoundView />
}
