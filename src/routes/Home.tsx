import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Brain,
  CheckCircle2,
  ClipboardList,
  Database,
  HeartPulse,
  Layers,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { HeroBanner } from "@/components/eir/HeroBanner"
import { PageHeader } from "@/components/eir/PageHeader"
import { StatCard } from "@/components/eir/StatCard"
import { StatusBadge } from "@/components/eir/StatusBadge"
import { useEir } from "@/context/EirContext"
import { errorMessage } from "@/lib/api"
import {
  ageOf,
  fetchStats,
  formatDate,
  listAnalyses,
  listPatients,
  routeForModel,
  type Analysis,
  type Patient,
  type Stats,
} from "@/lib/recordsApi"
import { fetchRiskModels } from "@/lib/riskApi"
import { fetchModels } from "@/lib/visionApi"

const FEATURE_CARDS = [
  {
    title: "ECG Analysis",
    description: "Inspect 9-lead cardiac waveforms and beat-to-beat HRV metrics.",
    to: "/signals?mode=ecg",
    image: "/assets/eir/card-ecg.webp",
    icon: HeartPulse,
  },
  {
    title: "EEG Analysis",
    description: "Explore 12-channel neural rhythms and spectral band power.",
    to: "/signals?mode=eeg",
    image: "/assets/eir/card-eeg.webp",
    icon: Brain,
  },
  {
    title: "Imaging Analysis",
    description: "Run five ONNX vision models with CAM attention heatmaps.",
    to: "/imaging",
    image: "/assets/eir/modality-mri.webp",
    icon: Layers,
  },
  {
    title: "Risk Prediction",
    description: "Score heart disease and stroke risk with log-odds drivers.",
    to: "/risk",
    image: "/assets/eir/card-lungs.webp",
    icon: ShieldCheck,
  },
  {
    title: "EIR Assistant",
    description: "Ask clinical questions or discuss saved patient findings.",
    to: "/assistant",
    image: "/assets/eir/card-assistant-wave.webp",
    icon: Sparkles,
  },
]

function greetingForHour() {
  const hour = new Date().getHours()
  if (hour < 12) return "Good morning,"
  if (hour < 18) return "Good afternoon,"
  return "Good evening,"
}

function shortDay(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" })
}

function patientInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "PT"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export default function Home() {
  const { profile, server } = useEir()
  const [stats, setStats] = useState<Stats | null>(null)
  const [flagged, setFlagged] = useState<Analysis[]>([])
  const [recent, setRecent] = useState<Analysis[]>([])
  const [patients, setPatients] = useState<Patient[]>([])
  const [modelCounts, setModelCounts] = useState<{ vision: number; risk: number } | null>(null)
  const [leftTab, setLeftTab] = useState<"flagged" | "patients">("flagged")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      fetchStats(),
      listAnalyses({ flagged: true, limit: 6 }),
      listAnalyses({ limit: 8 }),
      listPatients(),
      fetchModels(),
      fetchRiskModels(),
    ])
      .then(([nextStats, nextFlagged, nextRecent, nextPatients, vision, risk]) => {
        setStats(nextStats)
        setFlagged(nextFlagged)
        setRecent(nextRecent)
        setPatients(nextPatients)
        setModelCounts({ vision: vision.length, risk: risk.length })
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
  }, [])

  const totalModels = modelCounts ? modelCounts.vision + modelCounts.risk : null
  const recent14Total = useMemo(
    () => (stats?.perDay ?? []).reduce((sum, d) => sum + d.count, 0),
    [stats],
  )

  const doctorLabel = useMemo(() => {
    const trimmed = profile.name.trim()
    if (!trimmed) return "Doctor"
    return trimmed
  }, [profile.name])

  return (
    <div className="flex flex-col gap-6">
      {/* Top Greeting + KPIs + Anatomical Hero Banner */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="flex flex-col justify-between gap-5 xl:col-span-7">
          <PageHeader
            title={greetingForHour()}
            accentTitle={doctorLabel}
            subtitle="Intelligence for Life — unified local AI analysis for medical imaging, physiological signals, and clinical risk."
          />

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <StatCard
              icon={Users}
              label="Patients"
              value={stats?.patients}
              tone="indigo"
              to="/patients"
            />
            <StatCard
              icon={ClipboardList}
              label="Saved Analyses"
              value={stats?.analyses}
              tone="violet"
              to="/history"
            />
            <StatCard
              icon={AlertTriangle}
              label="Flagged Cases"
              value={stats?.flagged}
              tone={stats && stats.flagged > 0 ? "rose" : "emerald"}
              to="/history?flagged=1"
            />
            <StatCard
              icon={Database}
              label="Active Models"
              value={totalModels}
              hint={modelCounts ? `${modelCounts.vision} img · ${modelCounts.risk} risk` : undefined}
              tone="azure"
              to="/models"
            />
          </div>
        </div>

        <div className="xl:col-span-5">
          <HeroBanner
            title="AI-Powered Clinical Insights"
            description="Run local ONNX imaging classifiers with attention heatmaps, score cardiovascular risk, and inspect ECG/EEG signals."
            image="/assets/eir/hero-anatomy-heart.webp"
            imageAlt="Translucent 3D anatomical heart with luminous ECG signal wave"
            badge="EIR Workspace"
            className="h-full"
            action={
              <Link
                to="/imaging"
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#141943] shadow-md transition hover:bg-[#EEF0FF]"
              >
                <Activity className="h-3.5 w-3.5 text-[#4349DF]" />
                New Analysis
                <ArrowRight className="h-3.5 w-3.5 text-[#4349DF]" />
              </Link>
            }
          />
        </div>
      </section>

      {error && (
        <div className="flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Link to="/settings" className="shrink-0 font-semibold underline">
            Server settings
          </Link>
        </div>
      )}

      {/* Five Illustrated Module Cards */}
      <section aria-label="Core clinical modules" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {FEATURE_CARDS.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.title}
              to={card.to}
              className="group relative flex min-h-[168px] flex-col justify-end overflow-hidden rounded-2xl bg-[#0D1333] p-4 text-white shadow-[0_14px_30px_-14px_rgba(11,15,36,0.52)] ring-1 ring-white/10 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_20px_36px_-14px_rgba(74,76,224,0.48)]"
            >
              <img
                src={card.image}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(11,15,36,0.12) 0%, rgba(16,22,58,0.58) 54%, rgba(11,15,36,0.92) 100%)",
                }}
              />
              <div className="relative z-10 flex items-end justify-between gap-2">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Icon className="h-4 w-4 shrink-0 text-[#C7C9FF]" />
                    <h3 className="font-display truncate text-[15px] font-bold tracking-tight text-white">
                      {card.title}
                    </h3>
                  </div>
                  <p className="line-clamp-2 text-[11.5px] leading-snug text-[#D3DAFF]">{card.description}</p>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/95 text-[#2B31A8] shadow-xs transition-transform duration-200 group-hover:translate-x-0.5">
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          )
        })}
      </section>

      {/* Priority Cases + Analysis Activity + Clinical Briefing */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Priority Cases / Recent Patients */}
        <div className="eir-card flex flex-col p-5 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl bg-muted/80 p-1">
              <button
                type="button"
                onClick={() => setLeftTab("flagged")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  leftTab === "flagged"
                    ? "bg-white text-primary shadow-2xs dark:bg-[#1D2554] dark:text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Flagged Cases ({flagged.length})
              </button>
              <button
                type="button"
                onClick={() => setLeftTab("patients")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  leftTab === "patients"
                    ? "bg-white text-primary shadow-2xs dark:bg-[#1D2554] dark:text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Patients ({patients.length})
              </button>
            </div>
            <Link
              to={leftTab === "flagged" ? "/history?flagged=1" : "/patients"}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {leftTab === "flagged" ? (
            flagged.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border py-10 text-center">
                <CheckCircle2 className="mb-2 h-7 w-7 text-emerald-500" />
                <p className="text-sm font-medium text-foreground">No flagged cases pending</p>
                <p className="mt-0.5 max-w-xs text-xs text-muted-foreground">
                  Positive imaging findings and above-threshold risk results saved in EIR appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border/60">
                {flagged.slice(0, 5).map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF0FF] font-display text-[11px] font-bold text-[#2B31A8] dark:bg-[#232A61] dark:text-[#C7C9FF]">
                        {patientInitials(item.patientName ?? item.title)}
                      </span>
                      <div className="min-w-0">
                        <Link
                          to={item.patientId ? `/patients?selected=${item.patientId}` : routeForModel(item.model)}
                          className="block truncate text-sm font-semibold text-foreground hover:text-primary"
                        >
                          {item.patientName ?? "Unassigned case"}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.title} · {item.summary}
                        </p>
                      </div>
                    </div>
                    <StatusBadge tone="critical" dot className="shrink-0">
                      Review
                    </StatusBadge>
                  </li>
                ))}
              </ul>
            )
          ) : patients.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border py-10 text-center">
              <Users className="mb-2 h-7 w-7 text-primary/60" />
              <p className="text-sm font-medium text-foreground">No patient records yet</p>
              <Link to="/patients" className="mt-2 text-xs font-semibold text-primary hover:underline">
                Add your first patient →
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-border/60">
              {patients.slice(0, 5).map((p) => {
                const age = ageOf(p)
                return (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF0FF] font-display text-[11px] font-bold text-[#2B31A8] dark:bg-[#232A61] dark:text-[#C7C9FF]">
                        {patientInitials(p.name)}
                      </span>
                      <div className="min-w-0">
                        <Link
                          to={`/patients?selected=${p.id}`}
                          className="block truncate text-sm font-semibold text-foreground hover:text-primary"
                        >
                          {p.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {[p.mrn ? `MRN ${p.mrn}` : null, age ? `${age} yrs` : null, `${p.analysisCount} saved`]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>
                    <StatusBadge tone={p.flaggedCount > 0 ? "warning" : "normal"} dot>
                      {p.flaggedCount > 0 ? `${p.flaggedCount} flagged` : "Routine"}
                    </StatusBadge>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* Analysis Activity (14-Day Spline Chart) */}
        <div className="eir-card flex flex-col p-5 xl:col-span-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-foreground">Analysis Activity</h3>
              <p className="text-xs text-muted-foreground">Saved imaging & risk results (last 14 days)</p>
            </div>
            <StatusBadge tone="info">{recent14Total} total</StatusBadge>
          </div>

          <div className="mt-1 flex-1 min-h-[200px]">
            <ResponsiveContainer width="100%" height={210}>
              <AreaChart data={stats?.perDay ?? []} margin={{ left: -24, right: 8, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="eirActivityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7C5CFF" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="#7C5CFF" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgba(130, 140, 195, 0.22)" />
                <XAxis
                  dataKey="day"
                  tickFormatter={shortDay}
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                  interval={2}
                  stroke="#747DA3"
                />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} stroke="#747DA3" />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #DCE0FA",
                    boxShadow: "0 10px 24px -10px rgba(43,49,168,0.22)",
                    fontSize: 12,
                  }}
                  labelFormatter={(day) => shortDay(String(day))}
                  formatter={(v: number) => [v, "Saved analyses"]}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#5B52EC"
                  strokeWidth={2.5}
                  fill="url(#eirActivityFill)"
                  activeDot={{ r: 5, fill: "#7C5CFF", stroke: "#ffffff", strokeWidth: 2 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Workspace Status & Model Usage Briefing */}
        <div className="eir-card flex flex-col justify-between p-5 xl:col-span-3">
          <div>
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEF0FF] text-primary dark:bg-[#232A61]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <h3 className="font-display text-base font-bold text-foreground">Workspace Briefing</h3>
                <p className="text-[11px] text-muted-foreground">Live local system summary</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xs font-semibold text-foreground">
                  {stats?.flagged ? `${stats.flagged} flagged case${stats.flagged === 1 ? "" : "s"}` : "No flagged alerts"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {stats?.flagged
                    ? "Review positive classifications and elevated risk predictions."
                    : "All saved analyses are currently within routine thresholds."}
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
                <p className="text-xs font-semibold text-foreground">
                  {server.online ? "Local Inference Operational" : "Inference Server Disconnected"}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {server.online
                    ? `${totalModels ?? 7} ONNX & risk models ready · Assistant ${server.chatEnabled ? "enabled" : "needs GROQ_API_KEY"}.`
                    : "Run `python server/app.py` to activate local inference."}
                </p>
              </div>

              {stats && stats.byModel.length > 0 && (
                <div className="rounded-xl border border-border/70 bg-muted/40 p-3 space-y-2">
                  <p className="text-xs font-semibold text-foreground">Most Used Tools</p>
                  {stats.byModel.slice(0, 3).map((entry) => (
                    <div key={entry.model} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <Link to={routeForModel(entry.model)} className="truncate font-medium text-foreground hover:text-primary">
                          {entry.title}
                        </Link>
                        <span className="tabular-nums text-muted-foreground">{entry.count}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#E3E7FA] dark:bg-[#232B5C]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#4349DF] to-[#7C5CFF]"
                          style={{ width: `${Math.max(8, (entry.count / Math.max(stats.analyses, 1)) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
            Research decision-support prototype. Not validated for autonomous clinical diagnosis.
          </p>
        </div>
      </section>

      {/* Recent Analyses Table */}
      <section className="eir-card p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-foreground">Recent Analyses</h3>
            <p className="text-xs text-muted-foreground">Latest saved imaging and risk evaluations across your workspace</p>
          </div>
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-primary transition hover:border-primary/40 hover:bg-secondary dark:bg-[#141A3B]"
          >
            View All Analyses <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border py-10 text-center">
            <p className="text-sm font-medium text-foreground">No saved analyses yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Run any Medical Imaging classifier or Risk Prediction model and save the result to populate this table.
            </p>
            <div className="mt-4 flex justify-center gap-2.5">
              <Link to="/imaging" className="eir-gradient-btn rounded-xl px-4 py-2 text-xs font-semibold">
                Open Medical Imaging
              </Link>
              <Link
                to="/risk"
                className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground hover:bg-secondary dark:bg-[#141A3B]"
              >
                Open Risk Prediction
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-border/80 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <th className="pb-2.5 pr-4">Patient</th>
                  <th className="pb-2.5 pr-4">Analysis</th>
                  <th className="pb-2.5 pr-4">Type</th>
                  <th className="pb-2.5 pr-4">Result Summary</th>
                  <th className="pb-2.5 pr-4">Status</th>
                  <th className="pb-2.5 text-right">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {recent.map((row) => (
                  <tr key={row.id} className="transition hover:bg-muted/40">
                    <td className="py-3 pr-4 font-medium text-foreground">
                      {row.patientId ? (
                        <Link to={`/patients?selected=${row.patientId}`} className="hover:text-primary hover:underline">
                          {row.patientName}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <Link to={routeForModel(row.model)} className="font-semibold text-foreground hover:text-primary">
                        {row.title}
                      </Link>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium capitalize text-secondary-foreground">
                        {row.kind === "vision" ? "Imaging" : "Risk"}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-foreground/85">{row.summary}</td>
                    <td className="py-3 pr-4">
                      <StatusBadge tone={row.flagged ? "warning" : "normal"} dot>
                        {row.flagged ? "Review" : "Routine"}
                      </StatusBadge>
                    </td>
                    <td className="py-3 text-right text-xs tabular-nums text-muted-foreground">
                      {formatDate(row.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
