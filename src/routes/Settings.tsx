import { useState } from "react"
import {
  Bell,
  Building2,
  Check,
  Database,
  Download,
  Laptop,
  Moon,
  Palette,
  RefreshCw,
  Server,
  Shield,
  Sun,
  Trash2,
  UserRound,
} from "lucide-react"

import { HeroBanner } from "@/components/eir/HeroBanner"
import { PageHeader } from "@/components/eir/PageHeader"
import { StatusBadge } from "@/components/eir/StatusBadge"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { useEir } from "@/context/EirContext"
import { getApiUrl, setCustomApiUrl } from "@/lib/api"
import { listAnalyses, listPatients } from "@/lib/recordsApi"

type SettingsTab = "account" | "appearance" | "preferences" | "server" | "data"

const TABS: { id: SettingsTab; label: string; icon: typeof UserRound }[] = [
  { id: "account", label: "Account & Profile", icon: UserRound },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "preferences", label: "Notifications & UI", icon: Bell },
  { id: "server", label: "Server & Integrations", icon: Server },
  { id: "data", label: "Local Data & Privacy", icon: Database },
]

export default function Settings() {
  const { profile, updateProfile, resetProfile, prefs, updatePrefs, server, refreshServer } = useEir()

  const [tab, setTab] = useState<SettingsTab>("account")
  const [form, setForm] = useState(profile)
  const [savedToast, setSavedToast] = useState<string | null>(null)
  const [apiInput, setApiInput] = useState(() => getApiUrl())
  const [testing, setTesting] = useState(false)
  const [exporting, setExporting] = useState(false)

  const flash = (msg: string) => {
    setSavedToast(msg)
    setTimeout(() => setSavedToast(null), 2600)
  }

  const saveAccount = () => {
    updateProfile(form)
    flash("Clinician profile saved locally.")
  }

  const handleServerSave = async () => {
    setCustomApiUrl(apiInput)
    setTesting(true)
    await refreshServer()
    setTesting(false)
    flash("Inference server endpoint updated and checked.")
  }

  const handleExportLocalData = async () => {
    setExporting(true)
    try {
      const [patients, analyses] = await Promise.all([listPatients(), listAnalyses({ limit: 500 })])
      const payload = {
        exportedAt: new Date().toISOString(),
        application: "EIR — Intelligence for Life",
        profile,
        patients,
        analyses,
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `eir-local-backup-${new Date().toISOString().slice(0, 10)}.json`
      a.click()
      URL.revokeObjectURL(url)
      flash(`Exported ${patients.length} patients and ${analyses.length} analyses.`)
    } catch {
      flash("Could not export: ensure the local EIR server is running.")
    } finally {
      setExporting(false)
    }
  }

  const clearAssistantHistory = () => {
    try {
      localStorage.removeItem("eir_assistant_messages_v1")
      document.cookie = "chatMessages=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/"
      document.cookie = "addedPages=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/"
      flash("EIR Assistant chat history cleared.")
    } catch {
      // ignore
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Hero */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="flex flex-col justify-center xl:col-span-6">
          <PageHeader
            title="EIR"
            accentTitle="Settings"
            subtitle="Configure your clinician profile, appearance theme, local inference server connection, and data controls."
          />
        </div>
        <div className="xl:col-span-6">
          <HeroBanner
            title="Workspace Configuration"
            description="Tailor your EIR desktop environment with persistent local preferences and transparent server diagnostics."
            image="/assets/eir/hero-settings.webp"
            badge="Local-First Configuration"
            compact
          />
        </div>
      </section>

      {/* Category Tab Strip */}
      <nav aria-label="Settings categories" className="flex flex-wrap items-center gap-2">
        {TABS.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                active
                  ? "eir-nav-active border-transparent"
                  : "border-border bg-white/85 text-foreground hover:border-primary/40 hover:bg-white dark:bg-[#141A3B]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          )
        })}

        {savedToast && (
          <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <Check className="h-3.5 w-3.5" />
            {savedToast}
          </span>
        )}
      </nav>

      {/* TAB 1: ACCOUNT & PROFILE */}
      {tab === "account" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="eir-card p-6 space-y-5 lg:col-span-7">
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">Clinician Profile</h2>
              <p className="text-xs text-muted-foreground">
                Stored locally on this device and displayed in the Dashboard greeting, top bar, and sidebar.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold text-muted-foreground">
                Full Name
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="rounded-xl bg-white dark:bg-[#0D132B]"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-muted-foreground">
                Email Address
                <Input
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="rounded-xl bg-white dark:bg-[#0D132B]"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-muted-foreground">
                Clinical Role
                <Input
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="rounded-xl bg-white dark:bg-[#0D132B]"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-muted-foreground">
                Specialty
                <Input
                  value={form.specialty}
                  onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                  className="rounded-xl bg-white dark:bg-[#0D132B]"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-muted-foreground sm:col-span-2">
                Phone (Optional)
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="rounded-xl bg-white dark:bg-[#0D132B]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={saveAccount}
                className="eir-gradient-btn rounded-xl px-5 py-2 text-xs font-semibold"
              >
                Save Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  resetProfile()
                  flash("Reset profile to defaults.")
                }}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                Reset Defaults
              </button>
            </div>
          </div>

          <div className="eir-card p-6 space-y-4 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg font-bold text-foreground">Institution Context</h2>
            </div>
            <p className="text-xs text-muted-foreground">
              Optional affiliation metadata included in local workspace exports.
            </p>
            <div className="space-y-3.5">
              <label className="block space-y-1.5 text-xs font-semibold text-muted-foreground">
                Organization / Clinic
                <Input
                  value={form.organization}
                  onChange={(e) => setForm({ ...form, organization: e.target.value })}
                  className="rounded-xl bg-white dark:bg-[#0D132B]"
                />
              </label>
              <label className="block space-y-1.5 text-xs font-semibold text-muted-foreground">
                Department
                <Input
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="rounded-xl bg-white dark:bg-[#0D132B]"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: APPEARANCE */}
      {tab === "appearance" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="eir-card p-6 space-y-6 lg:col-span-7">
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">Theme & Visual System</h2>
              <p className="text-xs text-muted-foreground">
                EIR defaults to bright Ivory Light mode for extended clinical readability, with optional Dark and System themes.
              </p>
            </div>

            <div className="space-y-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Color Mode</span>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: "light" as const, label: "Light", icon: Sun },
                  { id: "dark" as const, label: "Dark", icon: Moon },
                  { id: "system" as const, label: "System", icon: Laptop },
                ].map((opt) => {
                  const Icon = opt.icon
                  const active = prefs.theme === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updatePrefs({ theme: opt.id })}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-3 text-xs font-semibold transition ${
                        active
                          ? "border-primary bg-[#EEF0FF] text-primary ring-2 ring-primary/20 dark:bg-[#1E2558] dark:text-white"
                          : "border-border bg-white/80 text-foreground hover:bg-secondary dark:bg-[#0D132B]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Accent Palette</span>
              <div className="flex flex-wrap items-center gap-3">
                {[
                  { id: "indigo" as const, label: "EIR Indigo", swatch: "#4A4CE0" },
                  { id: "violet" as const, label: "Luminous Violet", swatch: "#7C5CFF" },
                  { id: "azure" as const, label: "Electric Azure", swatch: "#2563EB" },
                ].map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => updatePrefs({ accent: a.id })}
                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      prefs.accent === a.id
                        ? "border-primary bg-[#EEF0FF] text-primary dark:bg-[#1E2558] dark:text-white"
                        : "border-border bg-white text-foreground dark:bg-[#0D132B]"
                    }`}
                  >
                    <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: a.swatch }} />
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">UI Density</span>
              <div className="grid grid-cols-2 gap-3 max-w-sm">
                {[
                  { id: "comfortable" as const, label: "Comfortable (Recommended)" },
                  { id: "compact" as const, label: "Compact" },
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => updatePrefs({ density: d.id })}
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                      prefs.density === d.id
                        ? "border-primary bg-[#EEF0FF] text-primary dark:bg-[#1E2558] dark:text-white"
                        : "border-border bg-white text-foreground dark:bg-[#0D132B]"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Mini Workspace Preview */}
          <div className="eir-card p-6 flex flex-col justify-between gap-4 lg:col-span-5">
            <div>
              <h3 className="font-display text-sm font-bold text-foreground">Live Preview</h3>
              <p className="text-xs text-muted-foreground">Typography: Manrope Display + Inter UI</p>
            </div>
            <div className="rounded-2xl border border-border bg-background p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="h-3 w-20 rounded-full bg-primary/80" />
                <div className="h-3 w-12 rounded-full bg-muted-foreground/30" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="h-14 rounded-xl bg-card border border-border p-2">
                  <div className="h-2 w-10 rounded bg-muted-foreground/30" />
                  <div className="mt-2 h-4 w-8 rounded bg-primary/75" />
                </div>
                <div className="h-14 rounded-xl bg-card border border-border p-2">
                  <div className="h-2 w-10 rounded bg-muted-foreground/30" />
                  <div className="mt-2 h-4 w-8 rounded bg-[#7C5CFF]/75" />
                </div>
                <div className="h-14 rounded-xl bg-card border border-border p-2">
                  <div className="h-2 w-10 rounded bg-muted-foreground/30" />
                  <div className="mt-2 h-4 w-8 rounded bg-[#4DA8FF]/75" />
                </div>
              </div>
              <div className="h-16 rounded-xl bg-[#0B0F24] p-3 flex items-end justify-between">
                <div className="space-y-1.5">
                  <div className="h-2.5 w-24 rounded bg-white/85" />
                  <div className="h-2 w-32 rounded bg-[#C7C9FF]/50" />
                </div>
                <div className="h-5 w-14 rounded-full bg-white/90" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PREFERENCES & NOTIFICATIONS */}
      {tab === "preferences" && (
        <div className="eir-card max-w-3xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold text-foreground">Workspace Notifications</h2>
            <p className="text-xs text-muted-foreground">Control in-app alerts and prototype guidance indicators.</p>
          </div>

          <div className="divide-y divide-border/70">
            <div className="flex items-center justify-between gap-4 py-3.5 first:pt-0">
              <div>
                <p className="text-sm font-semibold text-foreground">Flagged Result Indicators</p>
                <p className="text-xs text-muted-foreground">
                  Highlight positive imaging predictions and above-threshold risk results in the top bar bell.
                </p>
              </div>
              <Switch
                checked={prefs.notifyFlagged}
                onCheckedChange={(v) => updatePrefs({ notifyFlagged: v })}
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5">
              <div>
                <p className="text-sm font-semibold text-foreground">Analysis Completion Feedback</p>
                <p className="text-xs text-muted-foreground">
                  Show confirmation states when results are saved to patient records.
                </p>
              </div>
              <Switch
                checked={prefs.notifyCompleted}
                onCheckedChange={(v) => updatePrefs({ notifyCompleted: v })}
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-3.5 last:pb-0">
              <div>
                <p className="text-sm font-semibold text-foreground">Research Prototype Notices</p>
                <p className="text-xs text-muted-foreground">
                  Display clinical scope reminders across AI inference and synthetic signal workspaces.
                </p>
              </div>
              <Switch
                checked={prefs.showResearchNotice}
                onCheckedChange={(v) => updatePrefs({ showResearchNotice: v })}
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SERVER & INTEGRATIONS */}
      {tab === "server" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="eir-card p-6 space-y-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">Local Python Inference Server</h2>
                <p className="text-xs text-muted-foreground">
                  Powers ONNX vision models, risk scoring, signal generation, SQLite records, and EIR Assistant.
                </p>
              </div>
              <StatusBadge tone={server.online ? "normal" : "critical"} dot>
                {server.online ? "Online" : "Offline"}
              </StatusBadge>
            </div>

            <label className="block space-y-1.5 text-xs font-semibold text-muted-foreground">
              Server Base URL
              <div className="flex gap-2">
                <Input
                  value={apiInput}
                  onChange={(e) => setApiInput(e.target.value)}
                  placeholder="http://127.0.0.1:5600"
                  className="rounded-xl bg-white font-mono text-xs dark:bg-[#0D132B]"
                />
                <button
                  type="button"
                  onClick={handleServerSave}
                  disabled={testing}
                  className="eir-gradient-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${testing ? "animate-spin" : ""}`} />
                  Save & Test
                </button>
              </div>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-muted/35 p-3.5">
                <p className="text-[11px] font-medium text-muted-foreground">Vision & Risk API</p>
                <p className="mt-1 font-display text-sm font-bold text-foreground">
                  {server.online ? "Connected (/api/models, /api/risk)" : "Unreachable — run python server/app.py"}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/35 p-3.5">
                <p className="text-[11px] font-medium text-muted-foreground">EIR Assistant LLM (Groq)</p>
                <p className="mt-1 font-display text-sm font-bold text-foreground">
                  {server.chatEnabled ? "Configured via server/.env" : "Disabled (GROQ_API_KEY unset)"}
                </p>
              </div>
            </div>
          </div>

          <div className="eir-card p-6 space-y-4 lg:col-span-5">
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">External Clinical Connectors</h2>
              <p className="text-xs text-muted-foreground">
                Future roadmap capabilities — not active in this local research prototype.
              </p>
            </div>
            <ul className="space-y-2.5 text-xs">
              {[
                { name: "EHR / FHIR Sync", desc: "Import patient demographics & encounters" },
                { name: "PACS / DICOM Bridge", desc: "Pull radiology studies directly from PACS" },
                { name: "Hardware ECG / EEG Stream", desc: "Connect live bedside physiological monitors" },
              ].map((conn) => (
                <li
                  key={conn.name}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-muted/25 p-3"
                >
                  <div>
                    <p className="font-semibold text-foreground">{conn.name}</p>
                    <p className="text-[11px] text-muted-foreground">{conn.desc}</p>
                  </div>
                  <StatusBadge tone="prototype">Planned</StatusBadge>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 5: LOCAL DATA & PRIVACY */}
      {tab === "data" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="eir-card p-6 space-y-4 lg:col-span-7">
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">Export & Local Storage</h2>
              <p className="text-xs text-muted-foreground">
                All patient records, notes, and saved analyses live inside a local SQLite database on this computer.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted/30 p-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Export Local Records (JSON)</p>
                <p className="text-xs text-muted-foreground">
                  Download a portable JSON snapshot of all patients and saved analysis results.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportLocalData}
                disabled={exporting}
                className="eir-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {exporting ? "Exporting..." : "Export JSON"}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-muted/30 p-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Clear Assistant Conversation History</p>
                <p className="text-xs text-muted-foreground">
                  Removes locally cached chat turns from browser storage without touching patient records.
                </p>
              </div>
              <button
                type="button"
                onClick={clearAssistantHistory}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear Chat
              </button>
            </div>
          </div>

          <div className="eir-card p-6 space-y-3 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" />
              <h2 className="font-display text-lg font-bold text-foreground">Regulatory & Privacy Notice</h2>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              EIR is an open local research prototype. Vision classification, risk scoring, and patient storage run strictly on your local machine; only messages explicitly submitted in EIR Assistant are sent to the configured Groq API endpoint.
            </p>
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/75 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-800/50 dark:bg-amber-950/35 dark:text-amber-200">
              EIR is <strong>not HIPAA-certified, FDA-cleared, or CE-marked</strong>. Do not enter identifiable protected health information (PHI) unless deployed under appropriate institutional safeguards.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
