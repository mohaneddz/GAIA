import { useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  Activity,
  ArrowRight,
  Clock,
  Cpu,
  LayoutDashboard,
  ScanSearch,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  X,
} from "lucide-react"
import { useEir } from "@/context/EirContext"
import { listPatients, type Patient } from "@/lib/recordsApi"

type QuickAction = {
  label: string
  subtitle: string
  to: string
  category: "Workspace" | "Imaging" | "Risk & Signals"
  icon: typeof LayoutDashboard
  keywords: string
}

const QUICK_ACTIONS: QuickAction[] = [
  { label: "Dashboard", subtitle: "Clinical overview & activity", to: "/", category: "Workspace", icon: LayoutDashboard, keywords: "home overview stats" },
  { label: "Patient Management", subtitle: "Directory, records & history", to: "/patients", category: "Workspace", icon: Users, keywords: "patients mrn records" },
  { label: "EIR Assistant", subtitle: "Conversational clinical AI", to: "/assistant", category: "Workspace", icon: Sparkles, keywords: "chat ai ask assistant" },
  { label: "Model Registry", subtitle: "Architecture, datasets & metrics", to: "/models", category: "Workspace", icon: Cpu, keywords: "models onnx accuracy confusion matrix" },
  { label: "Analysis History", subtitle: "Saved results & flagged reviews", to: "/history", category: "Workspace", icon: Clock, keywords: "reports history saved" },
  { label: "Settings", subtitle: "Profile, appearance & server config", to: "/settings", category: "Workspace", icon: Settings, keywords: "preferences theme account" },
  { label: "Brain MRI Classifier", subtitle: "Glioma, meningioma, pituitary & normal", to: "/imaging?modality=brain", category: "Imaging", icon: ScanSearch, keywords: "mri neurology brain tumour" },
  { label: "Chest X-ray Pneumonia", subtitle: "Paediatric radiograph screening", to: "/imaging?modality=pneumonia", category: "Imaging", icon: ScanSearch, keywords: "xray lungs chest pulmonology" },
  { label: "Breast Ultrasound", subtitle: "Malignant vs normal/benign screening", to: "/imaging?modality=breast", category: "Imaging", icon: ScanSearch, keywords: "ultrasound radiology breast" },
  { label: "Blood Cell Classifier", subtitle: "8 peripheral smear cell types", to: "/imaging?modality=blood", category: "Imaging", icon: ScanSearch, keywords: "pathology hematology smear cells" },
  { label: "Skin Lesion Analysis", subtitle: "7 dermatoscopic lesion classes", to: "/imaging?modality=skin", category: "Imaging", icon: ScanSearch, keywords: "dermatology melanoma skin ham10000" },
  { label: "ECG & EEG Signal Analysis", subtitle: "Synchronized waveform viewer & vitals", to: "/signals", category: "Risk & Signals", icon: Activity, keywords: "ecg eeg waveform heart brain rhythm" },
  { label: "Heart Disease Risk", subtitle: "Coronary artery disease probability", to: "/risk?model=heart", category: "Risk & Signals", icon: ShieldCheck, keywords: "cardiology risk heart ascid cad" },
  { label: "Stroke Risk", subtitle: "Comorbidity & lifestyle risk score", to: "/risk?model=stroke", category: "Risk & Signals", icon: ShieldCheck, keywords: "neurology stroke risk score" },
]

export function CommandPalette() {
  const { commandOpen, setCommandOpen } = useEir()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState("")
  const [patients, setPatients] = useState<Patient[]>([])

  useEffect(() => {
    if (!commandOpen) {
      setQuery("")
      return
    }
    setTimeout(() => inputRef.current?.focus(), 30)
  }, [commandOpen])

  useEffect(() => {
    if (!commandOpen) return
    const timer = setTimeout(() => {
      listPatients(query.trim())
        .then((list) => setPatients(list.slice(0, 5)))
        .catch(() => setPatients([]))
    }, 120)
    return () => clearTimeout(timer)
  }, [commandOpen, query])

  useEffect(() => {
    if (!commandOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCommandOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [commandOpen, setCommandOpen])

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return QUICK_ACTIONS.slice(0, 8)
    return QUICK_ACTIONS.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.keywords.toLowerCase().includes(q),
    )
  }, [query])

  if (!commandOpen) return null

  const go = (to: string) => {
    setCommandOpen(false)
    navigate(to)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#0B0F24]/45 px-4 pt-[10vh] backdrop-blur-xs"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#D4D9FB] bg-white shadow-[0_24px_60px_-15px_rgba(11,15,36,0.38)] dark:border-[#2B356B] dark:bg-[#111632]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
          <Search className="h-4 w-4 text-primary" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && query.trim()) {
                if (filteredActions.length > 0) {
                  go(filteredActions[0].to)
                } else {
                  go(`/assistant?prompt=${encodeURIComponent(query.trim())}`)
                }
              }
            }}
            placeholder="Search patients, tools, models, or ask EIR..."
            className="flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(false)}
            className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2.5 space-y-3">
          {query.trim().length > 1 && (
            <button
              type="button"
              onClick={() => go(`/assistant?prompt=${encodeURIComponent(query.trim())}`)}
              className="flex w-full items-center justify-between rounded-xl border border-[#D8DCFF] bg-[#F2F4FF] px-3.5 py-2.5 text-left transition hover:bg-[#E8ECFF] dark:border-[#343E7D] dark:bg-[#1B224C]"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg eir-gradient-btn">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">Ask EIR Assistant</p>
                  <p className="text-xs text-muted-foreground line-clamp-1">“{query.trim()}”</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-primary" />
            </button>
          )}

          {patients.length > 0 && (
            <div>
              <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Patients
              </p>
              <div className="space-y-0.5">
                {patients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => go(`/patients?selected=${p.id}`)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition hover:bg-secondary"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF0FF] text-primary dark:bg-[#232A61]">
                        <UserRound className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{p.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {p.mrn ? `MRN ${p.mrn}` : "Local record"} · {p.analysisCount} saved
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Workspaces & AI Tools
            </p>
            {filteredActions.length === 0 ? (
              <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                No matching workspace. Press Enter to ask EIR Assistant.
              </p>
            ) : (
              <div className="space-y-0.5">
                {filteredActions.map((item) => {
                  const Icon = item.icon
                  return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => go(item.to)}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition hover:bg-secondary"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{item.label}</p>
                          <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
                        </div>
                      </div>
                      <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {item.category}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border bg-muted/40 px-4 py-2 text-[11px] text-muted-foreground">
          <span>Navigate directly to any patient, model, or clinical module</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  )
}
