import { useEffect, useState, type ReactNode } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  History,
  Info,
  Loader2,
  RotateCcw,
  ShieldAlert,
} from "lucide-react"
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { StatusBadge } from "@/components/eir/StatusBadge"
import { Input } from "@/components/ui/input"
import AnalysisList from "@/components/records/AnalysisList"
import SaveAnalysis from "@/components/records/SaveAnalysis"
import { errorMessage } from "@/lib/api"
import { listAnalyses, type Analysis } from "@/lib/recordsApi"
import {
  fetchRiskModel,
  scoreRisk,
  type RiskCard,
  type RiskFeature,
  type RiskInputs,
  type RiskResult,
} from "@/lib/riskApi"
import { percent } from "@/lib/visionApi"

const defaultsOf = (card: RiskCard): RiskInputs =>
  Object.fromEntries(card.features.map((f) => [f.key, f.default]))

function RiskArcGauge({ probability, aboveThreshold }: { probability: number; aboveThreshold: boolean }) {
  const clamped = Math.max(0, Math.min(1, probability))
  const radius = 64
  const circumference = Math.PI * radius
  const dashOffset = circumference * (1 - clamped)
  const strokeColor = aboveThreshold ? "#E11D48" : clamped > 0.35 ? "#7C5CFF" : "#4349DF"

  return (
    <div className="relative flex flex-col items-center justify-center">
      <svg width="164" height="96" viewBox="0 0 164 96" className="overflow-visible">
        <defs>
          <linearGradient id="eir-risk-arc" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#4DA8FF" />
            <stop offset="55%" stopColor="#7C5CFF" />
            <stop offset="100%" stopColor={strokeColor} />
          </linearGradient>
        </defs>
        {/* Background track */}
        <path
          d="M 18 82 A 64 64 0 0 1 146 82"
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          strokeLinecap="round"
          className="text-muted"
        />
        {/* Active progress arc */}
        <path
          d="M 18 82 A 64 64 0 0 1 146 82"
          fill="none"
          stroke="url(#eir-risk-arc)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-300"
        />
      </svg>
      <div className="-mt-9 text-center">
        <p className="font-display text-3xl font-extrabold tabular-nums tracking-tight text-foreground">
          {percent(probability)}
        </p>
        <p className="text-[11px] font-medium text-muted-foreground">model probability</p>
      </div>
    </div>
  )
}

function FeatureField({
  feature,
  value,
  onChange,
}: {
  feature: RiskFeature
  value: number | string
  onChange: (v: number | string) => void
}) {
  if (feature.type === "number") {
    return (
      <label className="block space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-foreground">{feature.label}</span>
          {feature.unit && <span className="text-[11px] text-muted-foreground">{feature.unit}</span>}
        </div>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            min={feature.min}
            max={feature.max}
            step={feature.step}
            value={value}
            onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
            className="h-9 rounded-xl bg-white/90 text-sm tabular-nums dark:bg-[#0D132B]"
          />
          <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">
            {feature.min}–{feature.max}
          </span>
        </div>
      </label>
    )
  }

  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-semibold text-foreground">{feature.label}</span>
      <div className="flex flex-wrap gap-1.5">
        {feature.options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              value === option.value
                ? "eir-nav-active border-transparent"
                : "border-border bg-white text-foreground hover:border-primary/50 dark:bg-[#0D132B]"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function Contributions({ result }: { result: RiskResult }) {
  const largest = Math.max(...result.contributions.map((c) => Math.abs(c.logOdds)), 0.01)

  return (
    <ul className="space-y-2.5">
      {result.contributions.map((c) => {
        const width = (Math.abs(c.logOdds) / largest) * 50
        const raises = c.logOdds > 0
        return (
          <li key={c.feature} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_52px] items-center gap-3 text-xs">
            <span className="truncate font-medium text-foreground" title={`${c.label}: ${c.value}`}>
              {c.label} <span className="text-muted-foreground">({c.value})</span>
            </span>
            <div className="relative h-4 rounded-full bg-muted/60">
              <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
              <div
                className={`absolute inset-y-0.5 rounded-full transition-all duration-200 ${
                  raises
                    ? "bg-gradient-to-r from-[#7C5CFF] to-[#E11D48]"
                    : "bg-gradient-to-l from-[#4DA8FF] to-[#10B981]"
                }`}
                style={raises ? { left: "50%", width: `${Math.max(2, width)}%` } : { right: "50%", width: `${Math.max(2, width)}%` }}
              />
            </div>
            <span
              className={`text-right font-mono text-[11px] font-semibold tabular-nums ${
                raises ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {raises ? "+" : ""}
              {c.logOdds.toFixed(2)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

export default function RiskCalculator({
  modelId,
  useFor = [],
  limits = [],
}: {
  modelId: string
  useFor?: ReactNode[]
  limits?: ReactNode[]
}) {
  const [card, setCard] = useState<RiskCard | null>(null)
  const [inputs, setInputs] = useState<RiskInputs>({})
  const [result, setResult] = useState<RiskResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<"calibration" | "guidance" | "history">("calibration")
  const [history, setHistory] = useState<Analysis[] | null>(null)

  useEffect(() => {
    setCard(null)
    setResult(null)
    setError(null)
    fetchRiskModel(modelId)
      .then((loaded) => {
        setCard(loaded)
        setInputs(defaultsOf(loaded))
      })
      .catch((err) => setError(errorMessage(err)))

    listAnalyses({ model: modelId, limit: 12 })
      .then(setHistory)
      .catch(() => setHistory([]))
  }, [modelId])

  useEffect(() => {
    if (!card) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      scoreRisk(modelId, inputs, controller.signal)
        .then((next) => {
          setResult(next)
          setError(null)
        })
        .catch((err) => {
          if (!controller.signal.aborted) setError(err.message)
        })
    }, 180)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [card, inputs, modelId])

  if (!card) {
    return (
      <div className="eir-card flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        {error ? (
          error
        ) : (
          <>
            <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading {modelId} risk model...
          </>
        )}
      </div>
    )
  }

  const ratio = result ? result.probability / Math.max(result.referenceProbability, 0.0001) : 1

  return (
    <div className="space-y-6">
      {/* Main Input Form + Live Risk Output */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Input Form */}
        <div className="eir-card p-5 sm:p-6 space-y-4 xl:col-span-5">
          <div className="flex items-start justify-between gap-2 border-b border-border/70 pb-3.5">
            <div>
              <h3 className="font-display text-lg font-bold text-foreground">Clinical Inputs</h3>
              <p className="text-xs text-muted-foreground">Score recalculates live on every change</p>
            </div>
            <button
              type="button"
              onClick={() => setInputs(defaultsOf(card))}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-2.5 py-1 text-xs font-semibold text-primary transition hover:bg-secondary dark:bg-[#0D132B]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {card.features.map((feature) => (
              <div key={feature.key} className={feature.type === "category" ? "sm:col-span-2" : ""}>
                <FeatureField
                  feature={feature}
                  value={inputs[feature.key] ?? ""}
                  onChange={(value) => setInputs((prev) => ({ ...prev, [feature.key]: value }))}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Result Gauge + Factor Contributions + Save */}
        <div className="flex flex-col gap-5 xl:col-span-7">
          <div className="eir-card p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/70 pb-3.5">
              <div>
                <h3 className="font-display text-lg font-bold text-foreground">{card.title}</h3>
                <p className="text-xs text-muted-foreground">{card.outcome}</p>
              </div>
              <StatusBadge tone="info">{card.model.type}</StatusBadge>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}

            {result && (
              <>
                <div className="grid grid-cols-1 items-center gap-5 rounded-2xl border border-[#DCE0FA] bg-gradient-to-br from-[#F4F6FF] to-white p-5 dark:border-[#2C366B] dark:from-[#151C42] dark:to-[#111632] sm:grid-cols-12">
                  <div className="sm:col-span-5 flex justify-center">
                    <RiskArcGauge probability={result.probability} aboveThreshold={result.aboveThreshold} />
                  </div>
                  <div className="space-y-2.5 sm:col-span-7">
                    <StatusBadge tone={result.aboveThreshold ? "critical" : "normal"} dot>
                      {result.aboveThreshold ? "Above" : "Below"} {percent(card.metrics.threshold)} Screening Threshold
                    </StatusBadge>
                    <p className="text-sm font-medium text-foreground">
                      {ratio >= 1
                        ? `${ratio.toFixed(1)}× higher than the dataset reference rate (${percent(result.referenceProbability)})`
                        : `${(1 / ratio).toFixed(1)}× lower than the dataset reference rate (${percent(result.referenceProbability)})`}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Threshold selected on training data ({card.splits.train.toLocaleString()} train /{" "}
                      {card.splits.test.toLocaleString()} held-out test patients).
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-sm font-bold text-foreground">
                        Contributing Factors (Exact Log-Odds)
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        Relative to the average patient in {card.dataset.name}: right raises risk, left lowers risk.
                      </p>
                    </div>
                  </div>
                  <Contributions result={result} />
                </div>

                <SaveAnalysis
                  resultKey={JSON.stringify(inputs)}
                  build={async () => ({ kind: "risk", model: modelId, inputs })}
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Secondary Tabbed Information: Calibration, Clinical Limits, Saved History */}
      <div className="eir-card p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3.5">
          <div>
            <h3 className="font-display text-base font-bold text-foreground">Model Validation & Clinical Context</h3>
            <p className="text-xs text-muted-foreground">
              Held-out test evaluation on {card.splits.test.toLocaleString()} patients from {card.dataset.name}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-muted/80 p-1">
            {[
              { id: "calibration" as const, label: "Calibration & Metrics" },
              { id: "guidance" as const, label: "Intended Use & Limits" },
              { id: "history" as const, label: `Saved (${history?.length ?? 0})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDetailTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  detailTab === tab.id ? "eir-nav-active" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {detailTab === "calibration" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "ROC AUC", value: card.metrics.auc.toFixed(3) },
                  { label: "Brier Score", value: card.metrics.brier.toFixed(3) },
                  { label: "Sensitivity", value: percent(card.metrics.sensitivity) },
                  { label: "Specificity", value: percent(card.metrics.specificity) },
                ].map((tile) => (
                  <div key={tile.label} className="rounded-xl border border-border bg-muted/35 p-3 text-center">
                    <p className="text-[11px] font-medium text-muted-foreground">{tile.label}</p>
                    <p className="mt-1 font-display text-lg font-extrabold tabular-nums text-foreground">
                      {tile.value}
                    </p>
                  </div>
                ))}
              </div>
              <p className="flex items-start gap-2 rounded-xl bg-muted/45 p-3.5 text-xs leading-relaxed text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  Sensitivity and specificity are evaluated at the {percent(card.metrics.threshold)} threshold. Training cohort prevalence:{" "}
                  <strong>{percent(card.prevalence)}</strong>. Source:{" "}
                  <a href={card.dataset.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
                    {card.dataset.name}
                  </a>{" "}
                  ({card.dataset.license}). {card.dataset.citation}.
                </span>
              </p>
            </div>

            <div className="lg:col-span-6">
              <p className="mb-1.5 font-display text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Test-Set Calibration Curve
              </p>
              <div className="rounded-2xl border border-border bg-muted/20 p-3">
                <ResponsiveContainer width="100%" height={190}>
                  <ScatterChart margin={{ left: -14, right: 10, top: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(130, 140, 195, 0.2)" />
                    <XAxis
                      type="number"
                      dataKey="predicted"
                      name="Predicted"
                      domain={[0, 1]}
                      ticks={[0, 0.25, 0.5, 0.75, 1]}
                      tickFormatter={(v) => `${Math.round(v * 100)}%`}
                      fontSize={11}
                      stroke="#747DA3"
                    />
                    <YAxis
                      type="number"
                      dataKey="observed"
                      name="Observed"
                      domain={[0, 1]}
                      ticks={[0, 0.25, 0.5, 0.75, 1]}
                      tickFormatter={(v) => `${Math.round(v * 100)}%`}
                      fontSize={11}
                      stroke="#747DA3"
                    />
                    <ReferenceLine
                      segment={[
                        { x: 0, y: 0 },
                        { x: 1, y: 1 },
                      ]}
                      stroke="#94A3B8"
                      strokeDasharray="4 4"
                      ifOverflow="hidden"
                    />
                    <Tooltip formatter={(v: number) => percent(v)} />
                    <Scatter data={card.metrics.calibration} fill="#5B52EC" isAnimationActive={false} />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Points aligned along the dashed diagonal indicate predicted probabilities match observed test-set rates.
              </p>
            </div>
          </div>
        )}

        {detailTab === "guidance" && (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-[#D8DCFF] bg-[#F5F6FF] p-5 dark:border-[#2C366B] dark:bg-[#141A3B]">
              <h4 className="mb-2.5 flex items-center gap-2 font-display text-sm font-bold text-foreground">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Intended Research Use
              </h4>
              <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-foreground/85">
                {useFor.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-5 dark:border-amber-800/50 dark:bg-amber-950/30">
              <h4 className="mb-2.5 flex items-center gap-2 font-display text-sm font-bold text-foreground">
                <ShieldAlert className="h-4 w-4 text-amber-600" /> Known Limitations
              </h4>
              <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-foreground/85">
                {limits.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {detailTab === "history" && (
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <History className="h-4 w-4 text-primary" /> Saved {card.title} evaluations
            </p>
            <AnalysisList
              analyses={history ?? []}
              showPatient
              empty={`No saved ${card.title.toLowerCase()} assessments yet.`}
            />
          </div>
        )}
      </div>
    </div>
  )
}
