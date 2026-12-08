import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type Props = {
  eyebrow?: string
  title: string
  accentTitle?: string
  subtitle: string
  actions?: ReactNode
  className?: string
}

export function PageHeader({ eyebrow, title, accentTitle, subtitle, actions, className }: Props) {
  const defaultEyebrow = new Date().toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  })

  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="space-y-1">
        <p className="text-xs font-medium tracking-wide text-muted-foreground">{eyebrow ?? defaultEyebrow}</p>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0F1430] dark:text-white sm:text-[2rem] leading-tight">
          {title}
          {accentTitle && (
            <>
              {" "}
              <span className="eir-text-gradient">{accentTitle}</span>
            </>
          )}
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  )
}
