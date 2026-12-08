import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

type Props = {
  title: string
  description: string
  image: string
  imageAlt?: string
  badge?: string
  action?: ReactNode
  compact?: boolean
  className?: string
}

export function HeroBanner({
  title,
  description,
  image,
  imageAlt = "",
  badge,
  action,
  compact = false,
  className,
}: Props) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[22px] bg-[#0B0F24] text-white shadow-[0_18px_40px_-18px_rgba(11,15,36,0.58)] ring-1 ring-white/10",
        compact ? "min-h-[152px]" : "min-h-[188px]",
        className,
      )}
    >
      {/* Background artwork */}
      <img
        src={image}
        alt={imageAlt}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-95 select-none"
      />
      {/* Left-to-right readability scrim */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(96deg, rgba(11,15,36,0.95) 0%, rgba(16,21,54,0.86) 44%, rgba(27,32,96,0.34) 76%, rgba(11,15,36,0.12) 100%)",
        }}
      />
      {/* Subtle violet top highlight */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{
          background: "linear-gradient(90deg, rgba(124,92,255,0) 0%, rgba(199,201,255,0.45) 50%, rgba(77,168,255,0) 100%)",
        }}
      />

      <div className={cn("relative z-10 flex h-full flex-col justify-between gap-4", compact ? "p-5 sm:p-6" : "p-6 sm:p-7")}>
        <div className="max-w-[62%] space-y-2">
          {badge && (
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium tracking-wide text-[#C7C9FF] backdrop-blur-sm">
              {badge}
            </span>
          )}
          <h2 className={cn("font-display font-bold tracking-tight text-white", compact ? "text-xl sm:text-[1.4rem]" : "text-2xl sm:text-[1.65rem] leading-tight")}>
            {title}
          </h2>
          <p className="text-xs leading-relaxed text-[#CBD3FF] sm:text-sm">{description}</p>
        </div>

        {action && <div className="flex flex-wrap items-center gap-2.5">{action}</div>}
      </div>
    </div>
  )
}
