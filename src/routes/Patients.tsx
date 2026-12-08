import { useCallback, useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Check,
  ClipboardList,
  FileText,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
  UserRound,
  Users,
} from "lucide-react"

import { HeroBanner } from "@/components/eir/HeroBanner"
import { PageHeader } from "@/components/eir/PageHeader"
import { StatCard } from "@/components/eir/StatCard"
import { StatusBadge } from "@/components/eir/StatusBadge"
import { Input } from "@/components/ui/input"
import AnalysisList from "@/components/records/AnalysisList"
import PatientForm from "@/components/records/PatientForm"
import { errorMessage } from "@/lib/api"
import { riskRoutes } from "@/lib/riskApi"
import { toolRoutes } from "@/lib/visionApi"
import {
  ageOf,
  createPatient,
  deleteAnalysis,
  deletePatient,
  formatDate,
  listAnalyses,
  listPatients,
  updatePatient,
  type Analysis,
  type Patient,
} from "@/lib/recordsApi"
import { useEir } from "@/context/EirContext"

const QUICK_TOOLS = [
  { label: "Brain MRI", route: toolRoutes.brain, category: "Imaging" },
  { label: "Chest X-ray", route: toolRoutes.pneumonia, category: "Imaging" },
  { label: "Breast Ultrasound", route: toolRoutes.breast, category: "Imaging" },
  { label: "Blood Cells", route: toolRoutes.blood, category: "Imaging" },
  { label: "Skin Lesion", route: toolRoutes.skin, category: "Imaging" },
  { label: "Heart Risk", route: riskRoutes.heart, category: "Risk" },
  { label: "Stroke Risk", route: riskRoutes.stroke, category: "Risk" },
]

const sexLabel = { F: "Female", M: "Male", X: "Other" }

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "PT"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function appendPatientParam(route: string, patientId: number) {
  return route.includes("?") ? `${route}&patient=${patientId}` : `${route}?patient=${patientId}`
}

function PatientDetailPanel({
  patient,
  onChanged,
  onDeleted,
}: {
  patient: Patient
  onChanged: (p: Patient) => void
  onDeleted: () => void
}) {
  const { refreshAlerts } = useEir()
  const [analyses, setAnalyses] = useState<Analysis[] | null>(null)
  const [tab, setTab] = useState<"summary" | "timeline" | "tools">("summary")
  const [editing, setEditing] = useState(false)
  const [notes, setNotes] = useState(patient.notes)
  const [noteState, setNoteState] = useState<"idle" | "saving" | "saved">("idle")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listAnalyses({ patient: patient.id })
      .then(setAnalyses)
      .catch((err) => setError(errorMessage(err)))
  }, [patient.id])

  const saveNotes = async () => {
    if (notes === patient.notes) return
    setNoteState("saving")
    try {
      const updated = await updatePatient(patient.id, { notes })
      onChanged(updated)
      setNoteState("saved")
      setTimeout(() => setNoteState("idle"), 2000)
    } catch (err) {
      setError(errorMessage(err))
      setNoteState("idle")
    }
  }

  const remove = async () => {
    if (!window.confirm(`Delete ${patient.name}? Saved analyses will remain in Analysis History without a linked patient.`)) {
      return
    }
    try {
      await deletePatient(patient.id)
      refreshAlerts()
      onDeleted()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const removeAnalysis = async (analysis: Analysis) => {
    if (!window.confirm(`Delete this ${analysis.title.toLowerCase()} result?`)) return
    await deleteAnalysis(analysis.id)
    setAnalyses((prev) => prev?.filter((a) => a.id !== analysis.id) ?? null)
    onChanged({
      ...patient,
      analysisCount: Math.max(0, patient.analysisCount - 1),
      flaggedCount: Math.max(0, patient.flaggedCount - Number(analysis.flagged)),
    })
    refreshAlerts()
  }

  const age = ageOf(patient)

  return (
    <div className="eir-card flex flex-col gap-5 p-5 sm:p-6">
      {/* Profile Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 pb-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4349DF] to-[#7C5CFF] font-display text-base font-bold text-white shadow-sm">
            {initials(patient.name)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-extrabold text-foreground">{patient.name}</h2>
              <StatusBadge tone={patient.flaggedCount > 0 ? "warning" : "normal"} dot>
                {patient.flaggedCount > 0 ? `${patient.flaggedCount} Flagged` : "Routine"}
              </StatusBadge>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {[
                patient.mrn ? `MRN ${patient.mrn}` : "No MRN",
                age !== null ? `${age} years` : null,
                patient.sex ? sexLabel[patient.sex] : null,
                `Added ${formatDate(patient.createdAt)}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            to={`/assistant?patient=${patient.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4D9FB] bg-[#F2F4FF] px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-[#E7EBFF] dark:border-[#343E7D] dark:bg-[#1B224C]"
          >
            <Sparkles className="h-3.5 w-3.5" /> Ask EIR
          </Link>
          <button
            type="button"
            onClick={() => setEditing(!editing)}
            title="Edit patient details"
            className="rounded-xl border border-border p-2 text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={remove}
            title="Delete patient"
            className="rounded-xl border border-border p-2 text-muted-foreground transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {editing && (
        <PatientForm
          initial={patient}
          submitLabel="Save Changes"
          onCancel={() => setEditing(false)}
          onSubmit={async (fields) => {
            onChanged(await updatePatient(patient.id, fields))
            setEditing(false)
          }}
        />
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-muted/70 p-1">
        {[
          { id: "summary" as const, label: "Record Summary" },
          { id: "timeline" as const, label: `Saved Analyses (${analyses?.length ?? patient.analysisCount})` },
          { id: "tools" as const, label: "Run Clinical Tools" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === item.id
                ? "eir-nav-active"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

      {tab === "summary" && (
        <div className="space-y-5">
          {/* Clinical Snapshot Tiles */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border/70 bg-muted/35 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">Age</p>
              <p className="mt-0.5 font-display text-lg font-bold text-foreground">{age !== null ? `${age} y` : "--"}</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/35 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">Sex</p>
              <p className="mt-0.5 font-display text-lg font-bold text-foreground">
                {patient.sex ? sexLabel[patient.sex] : "--"}
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/35 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">Analyses</p>
              <p className="mt-0.5 font-display text-lg font-bold tabular-nums text-foreground">
                {patient.analysisCount}
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/35 p-3">
              <p className="text-[11px] font-medium text-muted-foreground">Last Activity</p>
              <p className="mt-0.5 truncate text-xs font-semibold text-foreground">
                {patient.lastAnalysisAt ? formatDate(patient.lastAnalysisAt) : "None yet"}
              </p>
            </div>
          </div>

          {/* Clinical Notes Editor */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor={`notes-${patient.id}`} className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <FileText className="h-3.5 w-3.5 text-primary" /> Clinical Notes & History
              </label>
              <span className="text-[11px] text-muted-foreground">
                {noteState === "saving" && "Saving..."}
                {noteState === "saved" && (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-600">
                    <Check className="h-3 w-3" /> Saved locally
                  </span>
                )}
                {noteState === "idle" && "Auto-saves when you click away"}
              </span>
            </div>
            <textarea
              id={`notes-${patient.id}`}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={saveNotes}
              rows={4}
              maxLength={4000}
              placeholder="Document allergies, active medications, relevant comorbidities, or follow-up plans..."
              className="w-full resize-y rounded-xl border border-input bg-white/90 px-3.5 py-2.5 text-sm leading-relaxed text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/20 dark:bg-[#0D132B]"
            />
          </div>

          {/* Latest 3 Analyses Preview */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-foreground">Recent Record Activity</h3>
              {analyses && analyses.length > 3 && (
                <button
                  type="button"
                  onClick={() => setTab("timeline")}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  See full timeline ({analyses.length})
                </button>
              )}
            </div>
            {analyses === null ? (
              <p className="py-4 text-xs text-muted-foreground">Loading saved analyses...</p>
            ) : (
              <AnalysisList
                analyses={analyses.slice(0, 3)}
                onDelete={removeAnalysis}
                empty="No saved analyses for this patient yet. Launch a tool in the Run Clinical Tools tab to begin."
              />
            )}
          </div>
        </div>
      )}

      {tab === "timeline" && (
        <div>
          {analyses === null ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading timeline...</p>
          ) : (
            <AnalysisList
              analyses={analyses}
              onDelete={removeAnalysis}
              empty="No saved analyses for this patient yet."
            />
          )}
        </div>
      )}

      {tab === "tools" && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Open any EIR tool pre-linked to <span className="font-semibold text-foreground">{patient.name}</span> so results can be saved directly to this record.
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {QUICK_TOOLS.map((tool) => (
              <Link
                key={tool.route}
                to={appendPatientParam(tool.route, patient.id)}
                className="group flex items-center justify-between rounded-xl border border-border bg-white/85 px-4 py-3 transition hover:border-primary/50 hover:bg-[#F3F5FF] dark:bg-[#141A3B] dark:hover:bg-[#1C2452]"
              >
                <div>
                  <p className="font-display text-sm font-bold text-foreground group-hover:text-primary">{tool.label}</p>
                  <p className="text-[11px] text-muted-foreground">{tool.category} workflow</p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" />
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function Patients() {
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = Number(searchParams.get("selected")) || null

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<"all" | "flagged" | "active">("all")
  const [patients, setPatients] = useState<Patient[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    listPatients(query)
      .then((list) => {
        setPatients(list)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
  }, [query])

  useEffect(() => {
    const timer = setTimeout(load, 150)
    return () => clearTimeout(timer)
  }, [load])

  const filtered = useMemo(() => {
    if (!patients) return []
    if (filter === "flagged") return patients.filter((p) => p.flaggedCount > 0)
    if (filter === "active") return patients.filter((p) => p.analysisCount > 0)
    return patients
  }, [patients, filter])

  const metrics = useMemo(() => {
    const list = patients ?? []
    return {
      total: list.length,
      withAnalyses: list.filter((p) => p.analysisCount > 0).length,
      flaggedPatients: list.filter((p) => p.flaggedCount > 0).length,
      totalAnalyses: list.reduce((sum, p) => sum + p.analysisCount, 0),
    }
  }, [patients])

  const select = (id: number | null) => setSearchParams(id ? { selected: String(id) } : {})
  const selected = patients?.find((p) => p.id === selectedId) ?? null
  const replace = (next: Patient) => setPatients((prev) => prev?.map((p) => (p.id === next.id ? next : p)) ?? null)

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Stats + Hero */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="flex flex-col justify-between gap-5 xl:col-span-7">
          <PageHeader
            title="Patient"
            accentTitle="Management"
            subtitle="Local patient directory, clinical notes, and longitudinal analysis records stored on this machine."
          />
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <StatCard icon={Users} label="Total Patients" value={patients ? metrics.total : null} tone="indigo" />
            <StatCard icon={UserCheck} label="With Analyses" value={patients ? metrics.withAnalyses : null} tone="azure" />
            <StatCard
              icon={AlertTriangle}
              label="Flagged Records"
              value={patients ? metrics.flaggedPatients : null}
              tone={metrics.flaggedPatients > 0 ? "rose" : "emerald"}
            />
            <StatCard icon={ClipboardList} label="Linked Results" value={patients ? metrics.totalAnalyses : null} tone="violet" />
          </div>
        </div>

        <div className="xl:col-span-5">
          <HeroBanner
            title="Unified Patient Records"
            description="Organize patient demographics, clinical notes, and saved AI imaging or risk results in a private local SQLite store."
            image="/assets/eir/hero-anatomy-heart.webp"
            badge="Local SQLite Store"
            compact
            className="h-full"
            action={
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#141943] shadow-md transition hover:bg-[#EEF0FF]"
              >
                <Plus className="h-3.5 w-3.5 text-[#4349DF]" />
                Add Patient
              </button>
            }
          />
        </div>
      </section>

      {/* Master-Detail Split */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Directory */}
        <div className="eir-card flex flex-col gap-4 p-5 xl:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-foreground">Patient Directory</h2>
              <p className="text-xs text-muted-foreground">
                {patients ? `${filtered.length} of ${patients.length} patient${patients.length === 1 ? "" : "s"}` : "Loading directory..."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreating(!creating)}
              className="eir-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Plus className="h-4 w-4" />
              {creating ? "Close Form" : "Add Patient"}
            </button>
          </div>

          {creating && (
            <PatientForm
              submitLabel="Create Patient"
              onCancel={() => setCreating(false)}
              onSubmit={async (fields) => {
                const patient = await createPatient(fields)
                setCreating(false)
                setQuery("")
                load()
                select(patient.id)
              }}
            />
          )}

          {/* Search + Filter Bar */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search patients by name or MRN..."
                className="rounded-xl bg-white/90 pl-9 dark:bg-[#0D132B]"
              />
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-muted/70 p-1">
              {[
                { id: "all" as const, label: "All" },
                { id: "flagged" as const, label: "Flagged" },
                { id: "active" as const, label: "Active" },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilter(pill.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    filter === pill.id
                      ? "bg-white text-primary shadow-2xs dark:bg-[#1D2554] dark:text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {error && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{error}</p>}

          {/* Compact Scannable Table */}
          {patients && filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border py-12 text-center">
              <UserRound className="mb-2 h-8 w-8 text-primary/50" />
              <p className="text-sm font-medium text-foreground">
                {query || filter !== "all" ? "No matching patients" : "No patients yet"}
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                {query || filter !== "all"
                  ? "Try clearing your search or switching the status filter."
                  : "Add a patient record to start linking imaging and risk analyses."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border/80 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="pb-2.5 pr-3">Patient</th>
                    <th className="pb-2.5 pr-3">Age / Sex</th>
                    <th className="pb-2.5 pr-3 text-center">Saved</th>
                    <th className="pb-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {filtered.map((patient) => {
                    const age = ageOf(patient)
                    const isSelected = patient.id === selectedId
                    return (
                      <tr
                        key={patient.id}
                        onClick={() => select(patient.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[#EEF0FF] dark:bg-[#1E2558]"
                            : "hover:bg-muted/45"
                        }`}
                      >
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-[11px] font-bold ${
                                isSelected
                                  ? "eir-nav-active"
                                  : "bg-[#EEF0FF] text-[#2B31A8] dark:bg-[#232A61] dark:text-[#C7C9FF]"
                              }`}
                            >
                              {initials(patient.name)}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-foreground">{patient.name}</p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {patient.mrn ? `MRN ${patient.mrn}` : "No MRN"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-muted-foreground whitespace-nowrap">
                          {[age !== null ? `${age} y` : "--", patient.sex ?? ""].filter(Boolean).join(" · ")}
                        </td>
                        <td className="py-2.5 pr-3 text-center text-xs font-semibold tabular-nums text-foreground">
                          {patient.analysisCount}
                        </td>
                        <td className="py-2.5 text-right">
                          <StatusBadge
                            tone={patient.flaggedCount > 0 ? "warning" : patient.analysisCount > 0 ? "normal" : "info"}
                            dot
                          >
                            {patient.flaggedCount > 0
                              ? `${patient.flaggedCount} Flagged`
                              : patient.analysisCount > 0
                                ? "Active"
                                : "New"}
                          </StatusBadge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Selected Patient Profile */}
        <div className="xl:col-span-6">
          {selected ? (
            <PatientDetailPanel
              key={selected.id}
              patient={selected}
              onChanged={replace}
              onDeleted={() => {
                select(null)
                load()
              }}
            />
          ) : (
            <div className="eir-card flex h-full min-h-[380px] flex-col items-center justify-center p-8 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF0FF] text-primary dark:bg-[#232A61]">
                <Activity className="h-6 w-6" />
              </div>
              <h3 className="font-display text-lg font-bold text-foreground">Select a Patient Record</h3>
              <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
                Choose any patient from the directory to view their clinical notes, longitudinal saved analyses, or launch an EIR model for them.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
