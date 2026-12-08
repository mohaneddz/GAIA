import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export type StatusTone = "normal" | "warning" | "critical" | "info" | "prototype"

const styles: Record<StatusTone, string> = {
  normal:
    "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60",
  warning:
    "bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60",
  critical:
    "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/60",
  info:
    "bg-[#EEF0FF] text-[#2B31A8] border-[#D3D8FF] dark:bg-[#232A61]/70 dark:text-[#C7C9FF] dark:border-[#3A438A]",
  prototype:
    "bg-[#F4F1FF] text-[#5B3FD9] border-[#DCD3FF] dark:bg-[#2B205C]/70 dark:text-[#D5C9FF] dark:border-[#493796]",
}

export function StatusBadge({
  tone = "info",
  children,
  dot = false,
  className,
}: {
  tone?: StatusTone
  children: ReactNode
  dot?: boolean
  className?: string
}) {
  const dotColor =
    tone === "normal"
      ? "bg-emerald-500"
      : tone === "warning"
        ? "bg-amber-500"
        : tone === "critical"
          ? "bg-rose-500"
          : tone === "prototype"
            ? "bg-[#7C5CFF]"
            : "bg-[#4A4CE0]"

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5",
        styles[tone],
        className,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dotColor)} />}
      {children}
    </span>
  )
}
