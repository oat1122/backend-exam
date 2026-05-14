import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type PageHeaderProps = {
  title: string
  description?: ReactNode
  actions?: ReactNode
  className?: string
}

export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="space-y-1">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight">{title}</h1>
        {description && (
          <div className="text-muted-foreground text-sm">{description}</div>
        )}
      </div>
      {/*
        `flex-wrap` instead of `shrink-0` — action toolbars (e.g. Board's
        Tabs + Jump + Search + Select) can exceed available width on narrow
        viewports. Allow them to wrap onto a second row instead of forcing
        the page wider than the viewport.
      */}
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
