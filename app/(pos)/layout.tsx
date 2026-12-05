import type { ReactNode } from "react"

import { PosShell } from "@/src/shared/features/dashboard/components/pos-shell"

export default function PosLayout({ children }: { children: ReactNode }) {
  return <PosShell>{children}</PosShell>
}
