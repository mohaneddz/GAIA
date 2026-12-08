import { useEffect, useRef, useState, type ReactNode } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { getCurrentWindow } from "@tauri-apps/api/window"
import { listen } from "@tauri-apps/api/event"
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  ChevronLeft,
  ChevronRight,
  Copy,
  Database,
  HelpCircle,
  Home,
  Layers,
  Menu,
  Minus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  Users,
  X,
} from "lucide-react"
import { EirLogo } from "@/components/eir/EirLogo"
import { CommandPalette } from "@/components/eir/CommandPalette"
import { StatusBadge } from "@/components/eir/StatusBadge"
import { useEir } from "@/context/EirContext"
import { formatDate, routeForModel } from "@/lib/recordsApi"
import { cn } from "@/lib/utils"

type NavItem = {
  label: string
  to: string
  icon: typeof Home
  match: (pathname: string) => boolean
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", to: "/", icon: Home, match: (p) => p === "/" },
  { label: "Patients", to: "/patients", icon: Users, match: (p) => p.startsWith("/patients") },
  {
    label: "Signals",
    to: "/signals",
    icon: Activity,
    match: (p) => p.startsWith("/signals") || p.includes("/ecg-ai") || p.includes("/eeg-ai"),
  },
  {
    label: "Imaging",
    to: "/imaging",
    icon: Layers,
    match: (p) =>
      p.startsWith("/imaging") ||
      p.includes("/scan-analyzer") ||
      p.includes("/chest-xray") ||
      p.includes("/breast-ultrasound") ||
      p.includes("/cell-classification") ||
      p.includes("/skin-lesion"),
  },
  {
    label: "Risk",
    to: "/risk",
    icon: ShieldCheck,
    match: (p) => p.startsWith("/risk") || p.includes("/risk-prediction") || p.includes("/stroke-risk"),
  },
  {
    label: "Assistant",
    to: "/assistant",
    icon: Sparkles,
    match: (p) => p.startsWith("/assistant") || p.startsWith("/chat"),
  },
  { label: "Models", to: "/models", icon: Database, match: (p) => p.startsWith("/models") },
  { label: "Reports", to: "/history", icon: BarChart3, match: (p) => p.startsWith("/history") },
  { label: "Settings", to: "/settings", icon: Settings, match: (p) => p.startsWith("/settings") },
]

function initials(name: string) {
  const parts = name
    .replace(/^Dr\.?\s*/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return "DR"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function WindowControls() {
  const isTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window
  const appWindow = isTauri ? getCurrentWindow() : null
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isMaximized, setIsMaximized] = useState(false)

  useEffect(() => {
    if (!appWindow) return
    let active = true
    const setup = async () => {
      try {
        if (!active) return
        setIsFullscreen(await appWindow.isFullscreen())
        setIsMaximized(await appWindow.isMaximized())
        await listen("tauri://enter-fullscreen", () => setIsFullscreen(true))
        await listen("tauri://exit-fullscreen", () => setIsFullscreen(false))
        await listen("tauri://resize", async () => {
          setIsMaximized(await appWindow.isMaximized())
        })
      } catch {
        // running outside Tauri webview
      }
    }
    setup()
    return () => {
      active = false
    }
  }, [appWindow])

  if (!isTauri || isFullscreen) return null

  return (
    <div className="ml-1 flex items-center gap-0.5 border-l border-border pl-2">
      <button
        type="button"
        onClick={() => appWindow?.minimize()}
        className="eir-window-btn"
        aria-label="Minimize window"
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={async () => {
          if (!appWindow) return
          await appWindow.toggleMaximize()
          setIsMaximized(await appWindow.isMaximized())
        }}
        className="eir-window-btn"
        aria-label={isMaximized ? "Restore window" : "Maximize window"}
      >
        {isMaximized ? <Copy className="h-3.5 w-3.5" /> : <Square className="h-3 w-3" />}
      </button>
      <button
        type="button"
        onClick={() => appWindow?.close()}
        className="eir-window-btn eir-window-btn-close"
        aria-label="Close window"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { profile, server, flaggedAlerts, setCommandOpen } = useEir()

  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [openPopover, setOpenPopover] = useState<"alerts" | "help" | null>(null)
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    setMobileOpen(false)
    setOpenPopover(null)
    mainRef.current?.scrollTo({ top: 0 })
  }, [pathname])

  const sidebarContent = (isCompact: boolean) => (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Subtle decorative lavender silk wave at bottom-left, echoing EIR identity */}
      <svg
        aria-hidden="true"
        viewBox="0 0 240 200"
        fill="none"
        className="pointer-events-none absolute -bottom-2 left-0 w-full opacity-65 dark:opacity-20"
      >
        <path
          d="M-20 110C40 75 95 145 160 118C205 99 225 70 260 85V210H-20V110Z"
          fill="url(#eir-silk-1)"
        />
        <path
          d="M-20 148C50 112 115 178 190 145C220 132 245 120 260 132V210H-20V148Z"
          fill="url(#eir-silk-2)"
        />
        <defs>
          <linearGradient id="eir-silk-1" x1="0" y1="80" x2="220" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C5CFF" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#4DA8FF" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="eir-silk-2" x1="0" y1="120" x2="220" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4349DF" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#C7C9FF" stopOpacity="0.1" />
          </linearGradient>
        </defs>
      </svg>

      {/* Brand Header */}
      <div
        data-tauri-drag-region
        className={cn(
          "relative z-10 flex h-16 shrink-0 items-center",
          isCompact ? "justify-center px-2" : "justify-between px-5",
        )}
      >
        <Link to="/" className="focus:outline-none">
          <EirLogo size={34} showWordmark={!isCompact} showTagline={!isCompact} />
        </Link>
        {!isCompact && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden rounded-lg p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground lg:inline-flex"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      {isCompact && (
        <div className="relative z-10 mb-2 flex justify-center">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="hidden rounded-lg p-1.5 text-muted-foreground transition hover:bg-secondary hover:text-foreground lg:inline-flex"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Primary Navigation */}
      <nav aria-label="Primary navigation" className="relative z-10 flex-1 space-y-1 overflow-y-auto px-3 py-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = item.match(pathname)
          return (
            <Link
              key={item.to}
              to={item.to}
              title={isCompact ? item.label : undefined}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-all duration-150",
                isCompact && "justify-center px-0",
                active
                  ? "eir-nav-active font-semibold"
                  : "text-[#383F66] hover:bg-[#EAEDFF]/80 hover:text-[#1D2468] dark:text-[#B9C1E8] dark:hover:bg-[#1B224B] dark:hover:text-white",
              )}
            >
              <Icon
                className={cn(
                  "h-[18px] w-[18px] shrink-0 transition-colors",
                  active ? "text-white" : "text-[#5B6391] group-hover:text-[#4349DF] dark:text-[#8E98CC]",
                )}
              />
              {!isCompact && <span className="truncate">{item.label}</span>}
            </Link>
          )
        })}
      </nav>

      {/* Clinician Profile Footer Card */}
      <div className="relative z-10 p-3">
        <Link
          to="/settings"
          className={cn(
            "flex items-center gap-2.5 rounded-2xl border border-[#DCE0FA]/80 bg-white/85 p-2.5 shadow-xs backdrop-blur-md transition hover:border-[#B6BEFF] dark:border-[#293366] dark:bg-[#141A3B]/90",
            isCompact && "justify-center p-2",
          )}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#4349DF] to-[#7C5CFF] font-display text-xs font-bold text-white shadow-xs">
            {initials(profile.name)}
          </div>
          {!isCompact && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">{profile.name}</p>
              <p className="truncate text-[11px] text-muted-foreground">{profile.specialty}</p>
            </div>
          )}
        </Link>
      </div>
    </div>
  )

  return (
    <div className="eir-canvas flex h-screen w-screen overflow-hidden text-foreground">
      <CommandPalette />

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "eir-sidebar-surface hidden shrink-0 border-r border-sidebar-border transition-[width] duration-200 lg:block",
          collapsed ? "w-[74px]" : "w-[228px]",
        )}
      >
        {sidebarContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0B0F24]/45 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="eir-sidebar-surface h-full w-[240px] border-r border-sidebar-border shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Sticky Topbar */}
        <header
          data-tauri-drag-region
          className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border/75 bg-white/75 px-4 backdrop-blur-md dark:bg-[#0D1229]/80 sm:px-6"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl p-2 text-muted-foreground hover:bg-secondary hover:text-foreground lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Command Search Bar */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="flex w-full max-w-md items-center justify-between gap-3 rounded-xl border border-[#DCE0FA] bg-[#F6F7FF]/90 px-3.5 py-2 text-left text-sm text-muted-foreground shadow-2xs transition hover:border-[#B6BEFF] hover:bg-white dark:border-[#263063] dark:bg-[#141A3A] dark:hover:bg-[#1A214A]"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Search className="h-4 w-4 shrink-0 text-[#5B6391]" />
                <span className="truncate">Search patients, analyses, models, or ask EIR...</span>
              </span>
              <kbd className="hidden shrink-0 items-center gap-0.5 rounded-md border border-border bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground dark:bg-[#1D2552] sm:inline-flex">
                Ctrl K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Local Inference Server Status */}
            <Link
              to="/settings"
              className="hidden items-center gap-1.5 rounded-full border border-border bg-white/80 px-2.5 py-1 text-xs font-medium text-muted-foreground transition hover:border-primary/40 hover:text-foreground dark:bg-[#141A3A] md:inline-flex"
              title="Local Python inference server status"
            >
              <span
                className={cn(
                  "h-2 w-2 rounded-full",
                  server.online === null
                    ? "bg-amber-400 animate-pulse"
                    : server.online
                      ? "bg-emerald-500"
                      : "bg-rose-500",
                )}
              />
              <span>
                {server.online === null
                  ? "Connecting..."
                  : server.online
                    ? "Inference Ready"
                    : "Server Offline"}
              </span>
            </Link>

            {/* Flagged Alerts Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "alerts" ? null : "alerts")}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-muted-foreground transition hover:border-border hover:bg-white hover:text-foreground dark:hover:bg-[#1A214A]"
                aria-label="Flagged case notifications"
              >
                <Bell className="h-[18px] w-[18px]" />
                {flaggedAlerts.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-[#7C5CFF] ring-2 ring-white dark:ring-[#0D1229]" />
                )}
              </button>

              {openPopover === "alerts" && (
                <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl border border-border bg-popover p-3 shadow-xl">
                  <div className="mb-2 flex items-center justify-between px-1">
                    <p className="font-display text-sm font-bold text-foreground">Flagged for Review</p>
                    <StatusBadge tone={flaggedAlerts.length > 0 ? "warning" : "normal"}>
                      {flaggedAlerts.length}
                    </StatusBadge>
                  </div>
                  {flaggedAlerts.length === 0 ? (
                    <p className="px-2 py-5 text-center text-xs text-muted-foreground">
                      No flagged imaging or risk analyses right now.
                    </p>
                  ) : (
                    <ul className="max-h-64 space-y-1.5 overflow-y-auto">
                      {flaggedAlerts.slice(0, 5).map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenPopover(null)
                              navigate(item.patientId ? `/patients?selected=${item.patientId}` : routeForModel(item.model))
                            }}
                            className="flex w-full items-start gap-2.5 rounded-xl p-2 text-left transition hover:bg-secondary"
                          >
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-foreground">{item.title}</p>
                              <p className="truncate text-[11px] text-muted-foreground">{item.summary}</p>
                              <p className="mt-0.5 text-[10px] text-muted-foreground">
                                {item.patientName ? `${item.patientName} · ` : ""}
                                {formatDate(item.createdAt)}
                              </p>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-2 border-t border-border pt-2">
                    <Link
                      to="/history"
                      onClick={() => setOpenPopover(null)}
                      className="block rounded-lg py-1.5 text-center text-xs font-semibold text-primary hover:bg-secondary"
                    >
                      View all analysis history
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Help & Prototype Disclaimer Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPopover(openPopover === "help" ? null : "help")}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-muted-foreground transition hover:border-border hover:bg-white hover:text-foreground dark:hover:bg-[#1A214A]"
                aria-label="About EIR"
              >
                <HelpCircle className="h-[18px] w-[18px]" />
              </button>

              {openPopover === "help" && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-border bg-popover p-4 shadow-xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <EirLogo size={24} showTagline />
                    <StatusBadge tone="prototype">Research</StatusBadge>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    EIR is an AI-assisted medical research and decision-support desktop workspace running local ONNX vision models, logistic risk calculators, and synthetic signal generators.
                  </p>
                  <p className="rounded-xl border border-amber-200/80 bg-amber-50/80 p-2.5 text-[11px] leading-relaxed text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200">
                    Not a clinically validated autonomous diagnostic device. Verify every model prediction against standard clinical judgement.
                  </p>
                </div>
              )}
            </div>

            <div className="hidden h-5 w-px bg-border sm:block" />

            {/* Clinician Identity Pill */}
            <Link
              to="/settings"
              className="hidden items-center gap-2.5 rounded-xl px-2 py-1 transition hover:bg-secondary sm:flex"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#4349DF] to-[#7C5CFF] font-display text-xs font-bold text-white">
                {initials(profile.name)}
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-semibold text-foreground">{profile.name}</p>
                <p className="text-[11px] text-muted-foreground">{profile.specialty}</p>
              </div>
            </Link>

            <WindowControls />
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main ref={mainRef} className="flex-1 overflow-y-auto">
          <div className="eir-page-container mx-auto flex w-full max-w-[1440px] flex-col gap-6 p-5 sm:p-7">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
