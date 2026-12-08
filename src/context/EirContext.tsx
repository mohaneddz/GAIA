import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import { fetchHealth } from "@/lib/signalApi"
import { listAnalyses, type Analysis } from "@/lib/recordsApi"

export type ClinicianProfile = {
  name: string
  email: string
  role: string
  specialty: string
  organization: string
  department: string
  phone: string
}

export type AppearancePrefs = {
  theme: "light" | "dark" | "system"
  accent: "indigo" | "azure" | "violet"
  density: "comfortable" | "compact"
  notifyFlagged: boolean
  notifyCompleted: boolean
  showResearchNotice: boolean
}

export type ServerStatus = {
  online: boolean | null
  chatEnabled: boolean
  checkedAt: number | null
}

const DEFAULT_PROFILE: ClinicianProfile = {
  name: "Dr. M. Karim",
  email: "m.karim@eir-research.local",
  role: "Attending Physician",
  specialty: "Cardiology",
  organization: "EIR Clinical Research Workspace",
  department: "Cardiology & Multi-Modal AI",
  phone: "+1 (415) 555-0198",
}

const DEFAULT_PREFS: AppearancePrefs = {
  theme: "light",
  accent: "indigo",
  density: "comfortable",
  notifyFlagged: true,
  notifyCompleted: true,
  showResearchNotice: true,
}

const PROFILE_KEY = "eir_profile_v1"
const PREFS_KEY = "eir_prefs_v1"

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...JSON.parse(raw) }
  } catch {
    return fallback
  }
}

type EirContextValue = {
  profile: ClinicianProfile
  updateProfile: (next: Partial<ClinicianProfile>) => void
  resetProfile: () => void
  prefs: AppearancePrefs
  updatePrefs: (next: Partial<AppearancePrefs>) => void
  server: ServerStatus
  refreshServer: () => Promise<void>
  flaggedAlerts: Analysis[]
  refreshAlerts: () => Promise<void>
  commandOpen: boolean
  setCommandOpen: (open: boolean) => void
}

const EirContext = createContext<EirContextValue | null>(null)

export function EirProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<ClinicianProfile>(() => loadStored(PROFILE_KEY, DEFAULT_PROFILE))
  const [prefs, setPrefs] = useState<AppearancePrefs>(() => loadStored(PREFS_KEY, DEFAULT_PREFS))
  const [server, setServer] = useState<ServerStatus>({ online: null, chatEnabled: false, checkedAt: null })
  const [flaggedAlerts, setFlaggedAlerts] = useState<Analysis[]>([])
  const [commandOpen, setCommandOpen] = useState(false)

  // Apply theme, accent, and density attributes to document root
  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia("(prefers-color-scheme: dark)")

    const applyTheme = () => {
      const dark = prefs.theme === "dark" || (prefs.theme === "system" && media.matches)
      root.classList.toggle("dark", dark)
    }

    applyTheme()
    media.addEventListener("change", applyTheme)
    root.dataset.accent = prefs.accent
    root.dataset.density = prefs.density
    return () => media.removeEventListener("change", applyTheme)
  }, [prefs.theme, prefs.accent, prefs.density])

  const updateProfile = useCallback((next: Partial<ClinicianProfile>) => {
    setProfile((prev) => {
      const updated = { ...prev, ...next }
      try {
        localStorage.setItem(PROFILE_KEY, JSON.stringify(updated))
      } catch {
        // ignore
      }
      return updated
    })
  }, [])

  const resetProfile = useCallback(() => {
    setProfile(DEFAULT_PROFILE)
    try {
      localStorage.removeItem(PROFILE_KEY)
    } catch {
      // ignore
    }
  }, [])

  const updatePrefs = useCallback((next: Partial<AppearancePrefs>) => {
    setPrefs((prev) => {
      const updated = { ...prev, ...next }
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(updated))
      } catch {
        // ignore
      }
      return updated
    })
  }, [])

  const refreshAlerts = useCallback(async () => {
    try {
      const items = await listAnalyses({ flagged: true, limit: 8 })
      setFlaggedAlerts(items)
    } catch {
      // ignore when server offline
    }
  }, [])

  const refreshServer = useCallback(async () => {
    try {
      const health = await fetchHealth()
      setServer({ online: health.status === "ok", chatEnabled: Boolean(health.chat), checkedAt: Date.now() })
      refreshAlerts()
    } catch {
      setServer({ online: false, chatEnabled: false, checkedAt: Date.now() })
    }
  }, [refreshAlerts])

  useEffect(() => {
    refreshServer()
    const timer = setInterval(refreshServer, 30000)
    return () => clearInterval(timer)
  }, [refreshServer])

  // Global Ctrl+K shortcut for command palette
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setCommandOpen((prev) => !prev)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <EirContext.Provider
      value={{
        profile,
        updateProfile,
        resetProfile,
        prefs,
        updatePrefs,
        server,
        refreshServer,
        flaggedAlerts,
        refreshAlerts,
        commandOpen,
        setCommandOpen,
      }}
    >
      {children}
    </EirContext.Provider>
  )
}

export function useEir() {
  const ctx = useContext(EirContext)
  if (!ctx) throw new Error("useEir must be used inside EirProvider")
  return ctx
}
