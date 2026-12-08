import type { LucideIcon } from "lucide-react"
import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"

type Tone = "indigo" | "violet" | "azure" | "amber" | "rose" | "emerald"

const toneStyles: Record<Tone, { box: string; icon: string }> = {
  indigo: {
    box: "bg-[#EEF0FF] dark:bg-[#242B63]/60 border-[#D8DCFF] dark:border-[#39428B]",
    icon: "text-[#4349DF] dark:text-[#98A4FF]",
  },
  violet: {
    box: "bg-[#F2EEFF] dark:bg-[#2F2463]/60 border-[#E0D6FF] dark:border-[#4D3B94]",
    icon: "text-[#7C5CFF] dark:text-[#BBA7FF]",
  },
  azure: {
    box: "bg-[#EAF5FF] dark:bg-[#163156]/60 border-[#CDE6FF] dark:border-[#244E82]",
    icon: "text-[#2584E8] dark:text-[#66B7FF]",
  },
  amber: {
    box: "bg-[#FFF6E5] dark:bg-[#493414]/60 border-[#FDE2B3] dark:border-[#78541D]",
    icon: "text-[#D97706] dark:text-[#FBBF24]",
  },
  rose: {
    box: "bg-[#FFF0F2] dark:bg-[#4F1A24]/60 border-[#FFD4DC] dark:border-[#822B3B]",
    icon: "text-[#E11D48] dark:text-[#FB7185]",
  },
  emerald: {
    box: "bg-[#ECFDF5] dark:bg-[#123B2B]/60 border-[#C6F6DF] dark:border-[#1E6045]",
    icon: "text-[#059669] dark:text-[#34D399]",
  },
}

type Props = {
  icon: LucideIcon
  label: string
  value: string | number | null | undefined
  hint?: string
  tone?: Tone
  to?: string
  className?: string
}

export function StatCard({ icon: Icon, label, value, hint, tone = "indigo", to, className }: Props) {
  const styles = toneStyles[tone]

  const content = (
    <div
      className={cn(
        "eir-card group flex flex-col justify-between gap-2.5 px-4 py-3.5 transition-all duration-200",
        to && "cursor-pointer hover:-translate-y-0.5 hover:border-[#B6BEFF] hover:shadow-[0_14px_30px_-14px_rgba(74,76,224,0.28)]",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium leading-tight text-muted-foreground">{label}</p>
        <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border", styles.box)}>
          <Icon className={cn("h-4 w-4", styles.icon)} />
        </div>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="font-display text-2xl font-extrabold tabular-nums tracking-tight text-foreground leading-none">
          {value ?? "--"}
        </span>
        {hint && <span className="text-[11px] font-medium text-muted-foreground">{hint}</span>}
      </div>
    </div>
  )

  return to ? <Link to={to} className="block h-full">{content}</Link> : content
}
