import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Activity,
  Brain,
  Camera,
  HeartPulse,
  Info,
  Pause,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Upload,
  UserRound,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { HeroBanner } from "@/components/eir/HeroBanner"
import { PageHeader } from "@/components/eir/PageHeader"
import { StatusBadge } from "@/components/eir/StatusBadge"
import { errorMessage } from "@/lib/api"
import { listPatients, type Patient } from "@/lib/recordsApi"
import {
  fetchEcg,
  fetchEeg,
  type EcgWindow,
  type EegWindow,
  type SignalSample,
} from "@/lib/signalApi"

type ViewMode = "both" | "ecg" | "eeg"

type UploadedSignal = {
  filename: string
  channels: string[]
  samples: SignalSample[]
  fsEstimate: number | null
}

type SignalSnapshot = {
  id: string
  timestamp: string
  mode: ViewMode
  source: "synthetic" | "uploaded"
  patientName: string | null
  hr: number | null
  rrStd: number | null
  alphaBeta: number | null
  dominantBand: string | null
}

const BAND_META = [
  { key: "delta" as const, label: "Delta", range: "1–4 Hz", color: "#2B31A8" },
  { key: "theta" as const, label: "Theta", range: "4–8 Hz", color: "#4349DF" },
  { key: "alpha" as const, label: "Alpha", range: "8–12 Hz", color: "#7C5CFF" },
  { key: "beta" as const, label: "Beta", range: "12–30 Hz", color: "#4DA8FF" },
  { key: "gamma" as const, label: "Gamma", range: "30–45 Hz", color: "#A78BFA" },
]

function parseUploadedSignal(text: string, filename: string): UploadedSignal {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
  if (lines.length < 5) {
    throw new Error("File must contain at least 5 rows of numeric signal values.")
  }

  const sep = lines[0].includes(",") ? "," : lines[0].includes("\t") ? "\t" : /\s+/
  const firstParts = lines[0].split(sep).map((s) => s.trim())
  const hasHeader = firstParts.some((cell) => Number.isNaN(Number(cell)))
  const startRow = hasHeader ? 1 : 0
  const dataLines = lines.slice(startRow, startRow + 3000)

  const colCount = dataLines[0].split(sep).filter(Boolean).length
  if (colCount < 1) throw new Error("Could not detect numeric columns.")

  let headers: string[]
  if (hasHeader) {
    headers = firstParts.slice(0, colCount)
  } else if (colCount === 1) {
    headers = ["channel_1"]
  } else {
    headers = ["time", ...Array.from({ length: colCount - 1 }, (_, i) => `ch${i + 1}`)]
  }

  const hasTimeCol = colCount > 1 && /^(t|time|sec|seconds|ms)$/i.test(headers[0])
  const channels = hasTimeCol ? headers.slice(1) : headers
  const samples: SignalSample[] = []

  for (let i = 0; i < dataLines.length; i++) {
    const nums = dataLines[i]
      .split(sep)
      .filter(Boolean)
      .map((v) => Number(v))
    if (nums.length < colCount || nums.some((n) => Number.isNaN(n))) continue

    const time = hasTimeCol ? nums[0] : Number((i / 250).toFixed(4))
    const row: SignalSample = { time }
    channels.forEach((ch, idx) => {
      row[ch] = nums[hasTimeCol ? idx + 1 : idx]
    })
    samples.push(row)
  }

  if (samples.length < 5) {
    throw new Error("Not enough valid numeric rows found in file.")
  }

  const dt = samples.length > 1 ? samples[1].time - samples[0].time : 0
  const fsEstimate = dt > 0 ? Math.round(1 / dt) : null

  return { filename, channels, samples, fsEstimate }
}

// Downsample slightly for crisp, smooth Recharts SVG rendering on 10s+ windows
function decimate(samples: SignalSample[], maxPoints = 650): SignalSample[] {
  if (samples.length <= maxPoints) return samples
  const step = Math.ceil(samples.length / maxPoints)
  return samples.filter((_, i) => i % step === 0)
}

export default function Signals({ initialMode = "both" }: { initialMode?: ViewMode }) {
  const [mode, setMode] = useState<ViewMode>(initialMode)
  const [patients, setPatients] = useState<Patient[]>([])
  const [selectedPatientId, setSelectedPatientId] = useState<string>("")

  // Live synthetic generator state
  const [live, setLive] = useState(true)
  const [targetHr, setTargetHr] = useState(72)
  const [targetHrv, setTargetHrv] = useState(30)
  const [duration, setDuration] = useState(10)
  const [showSimControls, setShowSimControls] = useState(false)

  // Fetched windows
  const [ecg, setEcg] = useState<EcgWindow | null>(null)
  const [eeg, setEeg] = useState<EegWindow | null>(null)
  const [activeLead, setActiveLead] = useState("lead1")
  const [activeChannel, setActiveChannel] = useState("C3")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Uploaded file state (distinct from synthetic!)
  const [uploaded, setUploaded] = useState<UploadedSignal | null>(null)
  const [uploadChannel, setUploadChannel] = useState<string>("")
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  // Session snapshot log
  const [snapshots, setSnapshots] = useState<SignalSnapshot[]>([])

  useEffect(() => {
    setMode(initialMode)
  }, [initialMode])

  useEffect(() => {
    listPatients()
      .then(setPatients)
      .catch(() => {})
  }, [])

  const loadSignals = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true)
      try {
        const tasks: Promise<unknown>[] = []
        if (mode === "both" || mode === "ecg") {
          tasks.push(fetchEcg(signal, { hr: targetHr, hrv: targetHrv, duration }).then(setEcg))
        }
        if (mode === "both" || mode === "eeg") {
          tasks.push(fetchEeg(signal, { duration }).then(setEeg))
        }
        await Promise.all(tasks)
        setError(null)
      } catch (err) {
        if (signal?.aborted) return
        setError(errorMessage(err))
      } finally {
        setLoading(false)
      }
    },
    [mode, targetHr, targetHrv, duration],
  )

  useEffect(() => {
    const controller = new AbortController()
    loadSignals(controller.signal)
    if (!live) return () => controller.abort()
    const timer = setInterval(() => loadSignals(controller.signal), 10000)
    return () => {
      controller.abort()
      clearInterval(timer)
    }
  }, [loadSignals, live])

  const ecgPoints = useMemo(() => (ecg ? decimate(ecg.samples, 700) : []), [ecg])
  const eegPoints = useMemo(() => (eeg ? decimate(eeg.samples, 700) : []), [eeg])
  const uploadedPoints = useMemo(() => (uploaded ? decimate(uploaded.samples, 700) : []), [uploaded])

  const bandChartData = useMemo(() => {
    if (!eeg) return []
    return BAND_META.map((b) => ({
      ...b,
      pct: Number((eeg.metrics.bandRelative[b.key] * 100).toFixed(1)),
    }))
  }, [eeg])

  const dominantBand = useMemo(() => {
    if (bandChartData.length === 0) return null
    return [...bandChartData].sort((a, b) => b.pct - a.pct)[0]
  }, [bandChartData])

  const selectedPatient = patients.find((p) => String(p.id) === selectedPatientId) ?? null

  const handleFileUpload = async (file: File) => {
    setUploadError(null)
    try {
      const text = await file.text()
      const parsed = parseUploadedSignal(text, file.name)
      setUploaded(parsed)
      setUploadChannel(parsed.channels[0])
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Failed to parse signal file")
    }
  }

  const captureSnapshot = () => {
    const snap: SignalSnapshot = {
      id: `${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      mode,
      source: uploaded ? "uploaded" : "synthetic",
      patientName: selectedPatient?.name ?? null,
      hr: ecg?.vitals.heartRate ?? null,
      rrStd: ecg?.vitals.rrStdMs ?? null,
      alphaBeta: eeg?.metrics.alphaBetaRatio ?? null,
      dominantBand: dominantBand ? `${dominantBand.label} (${dominantBand.pct}%)` : null,
    }
    setSnapshots((prev) => [snap, ...prev].slice(0, 8))
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Hero */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="flex flex-col justify-center gap-2 xl:col-span-6">
          <PageHeader
            title="Signal"
            accentTitle="Analysis"
            subtitle="Dedicated ECG and EEG waveform studio with lead/channel inspection, R-peak vitals, and FFT spectral band metrics."
          />
        </div>
        <div className="xl:col-span-6">
          <HeroBanner
            title="ECG + EEG Signal Studio"
            description="Visualize multi-lead cardiac rhythms and 12-channel cortical waveforms side by side with real-time spectral measurements."
            image="/assets/eir/hero-signals.webp"
            badge="Synthetic Generator & CSV Inspector"
            compact
          />
        </div>
      </section>

      {/* Primary Workspace Toolbar */}
      <section className="eir-card flex flex-wrap items-center justify-between gap-3 p-3.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Patient Context Dropdown */}
          <div className="flex items-center gap-2 rounded-xl border border-border bg-white/90 px-3 py-1.5 dark:bg-[#0D132B]">
            <UserRound className="h-4 w-4 text-primary" />
            <select
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              aria-label="Session patient context"
              className="bg-transparent text-xs font-semibold text-foreground outline-none"
            >
              <option value="">No patient selected</option>
              {patients.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name} {p.mrn ? `(${p.mrn})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Mode Tabs */}
          <div className="flex items-center gap-1 rounded-xl bg-muted/80 p-1">
            {[
              { id: "both" as const, label: "ECG + EEG", icon: Activity },
              { id: "ecg" as const, label: "ECG", icon: HeartPulse },
              { id: "eeg" as const, label: "EEG", icon: Brain },
            ].map((item) => {
              const Icon = item.icon
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    mode === item.id
                      ? "eir-nav-active"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSimControls((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              showSimControls
                ? "border-primary bg-[#EEF0FF] text-primary dark:bg-[#1E2558]"
                : "border-border bg-white text-foreground hover:bg-secondary dark:bg-[#0D132B]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Generator Params
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary/40 hover:bg-secondary dark:bg-[#0D132B]"
          >
            <Upload className="h-3.5 w-3.5 text-primary" />
            Inspect CSV / TXT
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.txt,.ecg,.eeg"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleFileUpload(file)
              e.target.value = ""
            }}
          />

          <button
            type="button"
            onClick={() => setLive((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              live
                ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                : "border-border bg-white text-muted-foreground dark:bg-[#0D132B]"
            }`}
          >
            {live ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {live ? "Live Window" : "Paused"}
          </button>

          <button
            type="button"
            onClick={() => loadSignals()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-secondary disabled:opacity-50 dark:bg-[#0D132B]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={captureSnapshot}
            className="eir-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold"
          >
            <Camera className="h-3.5 w-3.5" />
            Snapshot
          </button>
        </div>
      </section>

      {/* Collapsible Synthetic Generator Parameter Bar */}
      {showSimControls && (
        <section className="eir-card grid grid-cols-1 gap-4 p-4 sm:grid-cols-3 sm:px-5">
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-foreground">
              <span>Simulated Heart Rate</span>
              <span className="tabular-nums text-primary">{targetHr} bpm</span>
            </div>
            <input
              type="range"
              min={45}
              max={150}
              value={targetHr}
              onChange={(e) => setTargetHr(Number(e.target.value))}
              className="w-full accent-[#5B52EC]"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-foreground">
              <span>R-R Variability (HRV)</span>
              <span className="tabular-nums text-primary">{targetHrv} ms</span>
            </div>
            <input
              type="range"
              min={0}
              max={120}
              value={targetHrv}
              onChange={(e) => setTargetHrv(Number(e.target.value))}
              className="w-full accent-[#5B52EC]"
            />
          </label>
          <label className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-foreground">
              <span>Window Duration</span>
              <span className="tabular-nums text-primary">{duration} s</span>
            </div>
            <input
              type="range"
              min={5}
              max={20}
              step={5}
              value={duration}
              onChange={(e) => setDuration(Number(e.target.value))}
              className="w-full accent-[#5B52EC]"
            />
          </label>
        </section>
      )}

      {/* Honest Signal Source Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D8DCFF] bg-[#F3F5FF]/90 px-4 py-2.5 text-xs text-[#2B31A8] dark:border-[#2E3874] dark:bg-[#141B40] dark:text-[#C7C9FF]">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 shrink-0" />
          <span>
            <strong>Simulated signal mode:</strong> Live ECG &amp; EEG waveforms come from EIR&apos;s local synthetic physiological generator (
            <code className="font-mono">/api/ecg</code> &amp; <code className="font-mono">/api/eeg</code>) for visualization and workflow testing, not a clinical diagnostic monitor.
          </span>
        </div>
        <StatusBadge tone="prototype">Synthetic Signal</StatusBadge>
      </div>

      {error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {error}
        </div>
      )}

      {uploadError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {uploadError}
        </div>
      )}

      {/* Optional Uploaded Real CSV/TXT Signal Viewer */}
      {uploaded && (
        <section className="eir-card p-5 space-y-4 border-emerald-200/90 dark:border-emerald-800/50">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <StatusBadge tone="normal" dot>Uploaded Recording</StatusBadge>
              <h3 className="font-display text-base font-bold text-foreground">{uploaded.filename}</h3>
              <span className="text-xs text-muted-foreground">
                {uploaded.samples.length.toLocaleString()} samples
                {uploaded.fsEstimate ? ` · ~${uploaded.fsEstimate} Hz` : ""}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={uploadChannel}
                onChange={(e) => setUploadChannel(e.target.value)}
                className="rounded-lg border border-input bg-white px-2.5 py-1 text-xs font-semibold dark:bg-[#0D132B]"
              >
                {uploaded.channels.map((ch) => (
                  <option key={ch} value={ch}>{ch}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setUploaded(null)}
                className="rounded-lg border border-border px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                Close File
              </button>
            </div>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={uploadedPoints} margin={{ left: -12, right: 12, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(130, 140, 195, 0.22)" />
                <XAxis dataKey="time" tickFormatter={(v) => `${Number(v).toFixed(1)}s`} fontSize={11} stroke="#747DA3" />
                <YAxis fontSize={11} stroke="#747DA3" />
                <Tooltip labelFormatter={(v) => `t = ${Number(v).toFixed(3)} s`} />
                <Line
                  dataKey={uploadChannel}
                  type="monotone"
                  stroke="#059669"
                  strokeWidth={1.8}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* CENTRAL LARGE SIGNAL VIEWER */}
      <section className="eir-card p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EEF0FF] text-primary dark:bg-[#232A61]">
              <Activity className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">Signal Viewer</h2>
              <p className="text-xs text-muted-foreground">
                {ecg ? `${ecg.fs} Hz · ${ecg.duration}s window` : "Connecting to signal stream..."}
                {selectedPatient ? ` · Context: ${selectedPatient.name}` : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge tone="prototype" dot>Simulated Stream</StatusBadge>
            <StatusBadge tone={live ? "normal" : "info"}>
              {live ? "Auto-refresh 10s" : "Frozen"}
            </StatusBadge>
          </div>
        </div>

        {/* ECG Channel Plot */}
        {(mode === "both" || mode === "ecg") && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2EEFF] px-2.5 py-1 text-xs font-bold text-[#6D47F5] dark:bg-[#2B205C] dark:text-[#C8B8FF]">
                  <HeartPulse className="h-3.5 w-3.5" /> ECG (mV)
                </span>
                <span className="text-xs text-muted-foreground">Active lead: {activeLead.toUpperCase()}</span>
              </div>

              <div className="flex flex-wrap gap-1">
                {(ecg?.leads ?? ["lead1", "lead2", "lead3", "lead4", "lead5", "lead6", "lead7", "lead8", "lead9"]).map(
                  (lead) => (
                    <button
                      key={lead}
                      type="button"
                      onClick={() => setActiveLead(lead)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold uppercase transition ${
                        activeLead === lead
                          ? "eir-nav-active"
                          : "bg-muted/80 text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                    >
                      {lead.replace("lead", "L")}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E6FC] bg-[#FAFbff] p-3 dark:border-[#242D5D] dark:bg-[#0D132B]">
              {ecgPoints.length === 0 ? (
                <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
                  {error ? "Start the EIR server to stream ECG waveforms." : "Loading ECG waveform..."}
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={mode === "ecg" ? 340 : 240}>
                  <LineChart data={ecgPoints} margin={{ left: -14, right: 12, top: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(124, 92, 255, 0.14)" />
                    <XAxis
                      dataKey="time"
                      tickFormatter={(v) => `${Number(v).toFixed(1)}s`}
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                      stroke="#747DA3"
                    />
                    <YAxis tickLine={false} axisLine={false} fontSize={11} stroke="#747DA3" domain={["auto", "auto"]} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid #DCE0FA",
                        fontSize: 12,
                      }}
                      labelFormatter={(v) => `t = ${Number(v).toFixed(2)} s`}
                      formatter={(v: number) => [`${v.toFixed(3)} mV`, activeLead.toUpperCase()]}
                    />
                    <Line
                      dataKey={activeLead}
                      type="monotone"
                      stroke="#7C5CFF"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        )}

        {/* EEG Channel Plot */}
        {(mode === "both" || mode === "eeg") && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#EAF4FF] px-2.5 py-1 text-xs font-bold text-[#2563EB] dark:bg-[#17305A] dark:text-[#7CC4FF]">
                  <Brain className="h-3.5 w-3.5" /> EEG (normalized µV)
                </span>
                <span className="text-xs text-muted-foreground">Channel: {activeChannel}</span>
              </div>

              <div className="flex flex-wrap gap-1">
                {(
                  eeg?.channels ?? ["Fp1", "Fp2", "F3", "F4", "C3", "C4", "P3", "P4", "O1", "O2", "T3", "T4"]
                ).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setActiveChannel(ch)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      activeChannel === ch
                        ? "eir-nav-active"
                        : "bg-muted/80 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E2E6FC] bg-[#FAFbff] p-3 dark:border-[#242D5D] dark:bg-[#0D132B]">
              {eegPoints.length === 0 ? (
                <div className="flex h-[260px] items-center justify-center text-sm text-muted-foreground">
                  {error ? "Start the EIR server to stream EEG waveforms." : "Loading EEG waveform..."}
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={mode === "eeg" ? 340 : 230}>
                  <LineChart data={eegPoints} margin={{ left: -14, right: 12, top: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(77, 168, 255, 0.16)" />
                    <XAxis
                      dataKey="time"
                      tickFormatter={(v) => `${Number(v).toFixed(1)}s`}
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                      stroke="#747DA3"
                    />
                    <YAxis tickLine={false} axisLine={false} fontSize={11} stroke="#747DA3" domain={["auto", "auto"]} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: "1px solid #DCE0FA",
                        fontSize: 12,
                      }}
                      labelFormatter={(v) => `t = ${Number(v).toFixed(2)} s`}
                      formatter={(v: number) => [`${v.toFixed(3)}`, activeChannel]}
                    />
                    <Line
                      dataKey={activeChannel}
                      type="monotone"
                      stroke="#3B5BFF"
                      strokeWidth={1.7}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Computed Metrics Row (Strictly real computed backend metrics!) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {(mode === "both" || mode === "ecg") && (
          <div className="eir-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">ECG Computed Metrics</h3>
                <p className="text-xs text-muted-foreground">Measured via R-peak detection on Lead 1 of current window</p>
              </div>
              <StatusBadge tone="info">Measured</StatusBadge>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Heart Rate", value: ecg?.vitals.heartRate !== null && ecg ? `${ecg.vitals.heartRate}` : "--", unit: "bpm" },
                { label: "Mean R-R", value: ecg?.vitals.rrMeanMs !== null && ecg ? `${ecg.vitals.rrMeanMs}` : "--", unit: "ms" },
                { label: "R-R Std (HRV)", value: ecg?.vitals.rrStdMs !== null && ecg ? `${ecg.vitals.rrStdMs}` : "--", unit: "ms" },
                { label: "Detected Beats", value: ecg ? `${ecg.vitals.beatCount}` : "--", unit: `in ${duration}s` },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-border/70 bg-muted/35 p-3.5 text-center">
                  <p className="text-[11px] font-medium text-muted-foreground">{m.label}</p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-foreground">{m.value}</p>
                  <p className="text-[11px] text-muted-foreground">{m.unit}</p>
                </div>
              ))}
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Intervals such as PR, QRS duration, and QTc are intentionally omitted because the synthetic ECG generator models simplified Gaussian complexes rather than clinical diagnostic morphology.
            </p>
          </div>
        )}

        {(mode === "both" || mode === "eeg") && (
          <div className="eir-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-foreground">EEG Spectral Band Power</h3>
                <p className="text-xs text-muted-foreground">Hann-windowed FFT relative band power across 12 channels</p>
              </div>
              <StatusBadge tone="info">
                α/β Ratio: {eeg ? eeg.metrics.alphaBetaRatio.toFixed(2) : "--"}
              </StatusBadge>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-5 items-center">
              <div className="sm:col-span-3 h-[160px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bandChartData} margin={{ left: -24, right: 6, top: 6, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgba(130, 140, 195, 0.2)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} stroke="#747DA3" />
                    <YAxis tickFormatter={(v) => `${v}%`} tickLine={false} axisLine={false} fontSize={11} stroke="#747DA3" />
                    <Tooltip formatter={(v: number) => [`${v}%`, "Relative Power"]} />
                    <Bar dataKey="pct" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                      {bandChartData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="sm:col-span-2 space-y-2">
                <div className="rounded-xl border border-border/70 bg-muted/35 p-3">
                  <p className="text-[11px] text-muted-foreground">Dominant Band</p>
                  <p className="font-display text-base font-bold text-foreground">
                    {dominantBand ? `${dominantBand.label} (${dominantBand.pct}%)` : "--"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">{dominantBand?.range ?? ""}</p>
                </div>
                <div className="rounded-xl border border-border/70 bg-muted/35 p-3">
                  <p className="text-[11px] text-muted-foreground">Channel RMS Variability</p>
                  <p className="font-display text-base font-bold tabular-nums text-foreground">
                    {eeg ? eeg.metrics.waveVariability.toFixed(3) : "--"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Session Snapshots Strip */}
      <section className="eir-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-foreground">Session Snapshots</h3>
            <p className="text-xs text-muted-foreground">
              Click Snapshot above to bookmark metrics from the active signal window during this session
            </p>
          </div>
          {snapshots.length > 0 && (
            <button
              type="button"
              onClick={() => setSnapshots([])}
              className="text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              Clear
            </button>
          )}
        </div>

        {snapshots.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border py-6 text-center text-xs text-muted-foreground">
            No snapshots captured yet in this session.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="flex items-center gap-3 rounded-xl border border-border bg-white/85 p-3 dark:bg-[#141A3B]"
              >
                <img
                  src={snap.mode === "eeg" ? "/assets/eir/card-eeg.webp" : "/assets/eir/card-ecg.webp"}
                  alt=""
                  className="h-12 w-14 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-foreground">
                    {snap.timestamp} · {snap.mode.toUpperCase()}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {snap.hr ? `HR ${snap.hr} bpm` : ""}
                    {snap.hr && snap.dominantBand ? " · " : ""}
                    {snap.dominantBand ?? ""}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {snap.patientName ?? "Session only"} · {snap.source}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
