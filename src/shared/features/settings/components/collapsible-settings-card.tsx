"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"

export interface CollapsibleSettingsCardProps {
  icon: React.ReactNode
  title: React.ReactNode
  description: React.ReactNode
  headerAction?: React.ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  contentClassName?: string
  children: React.ReactNode
}

export function CollapsibleSettingsCard({
  icon,
  title,
  description,
  headerAction,
  open,
  defaultOpen = true,
  onOpenChange,
  contentClassName = "",
  children,
}: CollapsibleSettingsCardProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const isControlled = open !== undefined
  const isOpen = isControlled ? open : uncontrolledOpen

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(nextOpen)
      }
      onOpenChange?.(nextOpen)
    },
    [isControlled, onOpenChange]
  )

  return (
    <Collapsible open={isOpen} onOpenChange={handleOpenChange}>
      <Card className="gap-0 py-0 shadow-xs">
        <CardHeader className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CollapsibleTrigger className="group flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              {icon}
              <div className="min-w-0 flex-1 space-y-0.5">
                <CardTitle className="text-base">{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
              </div>
              <span
                aria-hidden="true"
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors group-hover:bg-muted group-hover:text-foreground"
              >
                <ChevronDown
                  className={`size-4 transition-transform duration-200 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </span>
            </CollapsibleTrigger>
            {headerAction ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {headerAction}
              </div>
            ) : null}
          </div>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className={`border-t p-4 ${contentClassName}`}>
            {children}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  )
}
