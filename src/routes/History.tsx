import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { AlertTriangle, CheckCircle2, ClipboardList, Filter, Search } from "lucide-react"

import { HeroBanner } from "@/components/eir/HeroBanner"
import { PageHeader } from "@/components/eir/PageHeader"
import { StatCard } from "@/components/eir/StatCard"
import { Input } from "@/components/ui/input"
import AnalysisList from "@/components/records/AnalysisList"
import { errorMessage } from "@/lib/api"
import { pageName } from "@/lib/pageNames"
import { riskRoutes } from "@/lib/riskApi"
import { toolRoutes } from "@/lib/visionApi"
import { deleteAnalysis, listAnalyses, type Analysis } from "@/lib/recordsApi"
import { useEir } from "@/context/EirContext"

const MODEL_OPTIONS = Object.entries({ ...toolRoutes, ...riskRoutes }).map(([id, route]) => ({
  id,
  name:
    id === "brain"
      ? "Brain MRI Classifier"
      : id === "pneumonia"
        ? "Chest X-ray Pneumonia"
        : id === "breast"
          ? "Breast Ultrasound"
          : id === "blood"
            ? "Blood Cell Classifier"
            : id === "skin"
              ? "Skin Lesion Classifier"
              : id === "heart"
                ? "Heart Disease Risk"
                : id === "stroke"
                  ? "Stroke Risk"
                  : pageName(route),
}))

export default function History() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { refreshAlerts } = useEir()
  const [model, setModel] = useState(searchParams.get("model") ?? "")
  const [flaggedOnly, setFlaggedOnly] = useState(searchParams.get("flagged") === "1")
  const [search, setSearch] = useState("")
  const [analyses, setAnalyses] = useState<Analysis[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listAnalyses({ model: model || undefined, flagged: flaggedOnly, limit: 200 })
      .then((list) => {
        setAnalyses(list)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
  }, [model, flaggedOnly])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!analyses) return []
    if (!q) return analyses
    return analyses.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        (a.patientName ?? "").toLowerCase().includes(q) ||
        a.note.toLowerCase().includes(q),
    )
  }, [analyses, search])

  const flaggedCount = useMemo(() => (analyses ?? []).filter((a) => a.flagged).length, [analyses])

  const remove = async (analysis: Analysis) => {
    if (!window.confirm(`Delete this ${analysis.title.toLowerCase()} result?`)) return
    await deleteAnalysis(analysis.id)
    setAnalyses((prev) => prev?.filter((a) => a.id !== analysis.id) ?? null)
    refreshAlerts()
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="flex flex-col justify-center xl:col-span-6">
          <PageHeader
            title="Analysis"
            accentTitle="History & Reports"
            subtitle="Complete archive of saved medical imaging classifications and cardiovascular risk predictions."
          />
        </div>
        <div className="xl:col-span-6">
          <HeroBanner
            title="Your Analysis Archive"
            description="Find saved imaging and risk results, review flagged cases, and return to patient records."
            image="/assets/eir/hero-history.webp"
            badge="Saved Results"
            compact
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard icon={ClipboardList} label="Loaded Results" value={analyses ? filtered.length : null} tone="indigo" />
        <StatCard
          icon={AlertTriangle}
          label="Flagged for Review"
          value={analyses ? flaggedCount : null}
          tone={flaggedCount > 0 ? "rose" : "emerald"}
        />
        <StatCard
          icon={CheckCircle2}
          label="Routine Results"
          value={analyses ? analyses.length - flaggedCount : null}
          tone="emerald"
        />
      </div>

      <section className="eir-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by patient, finding, model, or note..."
              className="rounded-xl bg-white/90 pl-9 dark:bg-[#0D132B]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <select
                value={model}
                onChange={(e) => {
                  const next = e.target.value
                  setModel(next)
                  setSearchParams((prev) => {
                    const params = new URLSearchParams(prev)
                    if (next) params.set("model", next)
                    else params.delete("model")
                    return params
                  })
                }}
                className="rounded-xl border border-input bg-white px-3 py-1.5 text-xs font-medium text-foreground dark:bg-[#0D132B]"
              >
                <option value="">All Models</option>
                {MODEL_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !flaggedOnly
                setFlaggedOnly(next)
                setSearchParams((prev) => {
                  const params = new URLSearchParams(prev)
                  if (next) params.set("flagged", "1")
                  else params.delete("flagged")
                  return params
                })
              }}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                flaggedOnly
                  ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200"
                  : "border-border bg-white text-muted-foreground hover:text-foreground dark:bg-[#0D132B]"
              }`}
            >
              Flagged Only
            </button>
          </div>
        </div>

        {error && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">{error}</p>}

        {analyses === null && !error ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Loading saved analyses...</p>
        ) : (
          <AnalysisList
            analyses={filtered}
            showPatient
            onDelete={remove}
            empty={
              model || flaggedOnly || search
                ? "No saved analyses match your current filters."
                : "No saved results yet. Run any Medical Imaging or Risk Prediction model and press Save."
            }
          />
        )}
      </section>
    </div>
  )
}
