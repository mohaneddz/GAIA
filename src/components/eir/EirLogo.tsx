import { useId } from "react"
import { cn } from "@/lib/utils"

type Props = {
  size?: number
  showWordmark?: boolean
  showTagline?: boolean
  inverted?: boolean
  className?: string
}

export function EirLogo({
  size = 36,
  showWordmark = true,
  showTagline = false,
  inverted = false,
  className,
}: Props) {
  const id = useId().replace(/:/g, "")

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_4px_10px_rgba(74,76,224,0.25)]"
      >
        <defs>
          <linearGradient id={`${id}-head`} x1="22" y1="8" x2="42" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={inverted ? "#C7C9FF" : "#8A6CFF"} />
            <stop offset="55%" stopColor={inverted ? "#7C5CFF" : "#5B54EE"} />
            <stop offset="100%" stopColor={inverted ? "#4DA8FF" : "#3B42C8"} />
          </linearGradient>
          <linearGradient id={`${id}-left`} x1="6" y1="22" x2="34" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4DA8FF" />
            <stop offset="48%" stopColor="#5D55EF" />
            <stop offset="100%" stopColor={inverted ? "#7C5CFF" : "#2B31A8"} />
          </linearGradient>
          <linearGradient id={`${id}-right`} x1="58" y1="22" x2="30" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#9B7BFF" />
            <stop offset="52%" stopColor="#6953EC" />
            <stop offset="100%" stopColor={inverted ? "#4DA8FF" : "#2B31A8"} />
          </linearGradient>
        </defs>
        <circle cx="32" cy="17.5" r="8.5" fill={`url(#${id}-head)`} />
        <path
          d="M30.5 55C18.5 51 9.5 40.5 7.5 26.2C7.2 24.1 9.1 22.6 11.1 23.4C21.2 27.4 28.4 36.2 31.2 48.2C31.7 50.6 31.6 53.3 30.5 55Z"
          fill={`url(#${id}-left)`}
        />
        <path
          d="M33.5 55C45.5 51 54.5 40.5 56.5 26.2C56.8 24.1 54.9 22.6 52.9 23.4C42.8 27.4 35.6 36.2 32.8 48.2C32.3 50.6 32.4 53.3 33.5 55Z"
          fill={`url(#${id}-right)`}
        />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              "font-display text-[1.45rem] font-extrabold tracking-[0.14em]",
              inverted ? "text-white" : "text-[#141943] dark:text-white",
            )}
          >
            EIR
          </span>
          {showTagline && (
            <span
              className={cn(
                "mt-0.5 text-[10px] font-medium tracking-[0.06em]",
                inverted ? "text-[#C7C9FF]" : "text-muted-foreground",
              )}
            >
              Intelligence for Life
            </span>
          )}
        </div>
      )}
    </div>
  )
}
