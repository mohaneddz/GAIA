import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  ArrowRight,
  Cpu,
  Database,
  ExternalLink,
  Info,
  Layers,
  Loader2,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

import { HeroBanner } from "@/components/eir/HeroBanner"
import { PageHeader } from "@/components/eir/PageHeader"
import { StatCard } from "@/components/eir/StatCard"
import { StatusBadge } from "@/components/eir/StatusBadge"
import { Input } from "@/components/ui/input"
import ConfusionMatrix from "@/components/vision/ConfusionMatrix"
import { errorMessage } from "@/lib/api"
import { fetchRiskModels, riskRoutes, type RiskCard } from "@/lib/riskApi"
import { fetchModels, percent, toolRoutes, type ModelCard } from "@/lib/visionApi"

type RegistryEntry =
  | { kind: "vision"; id: string; title: string; modality: string; architecture: string; primaryMetric: string; auc: number; trainedAt: string; route: string; card: ModelCard }
  | { kind: "risk"; id: string; title: string; modality: string; architecture: string; primaryMetric: string; auc: number; trainedAt: string; route: string; card: RiskCard }

const formatDuration = (seconds: number) =>
  seconds < 90 ? `${seconds} s` : `${Math.round(seconds / 60)} min`

export default function Models() {
  const [visionModels, setVisionModels] = useState<ModelCard[] | null>(null)
  const [riskModels, setRiskModels] = useState<RiskCard[]>([])
  const [category, setCategory] = useState<"all" | "vision" | "risk">("all")
  const [query, setQuery] = useState("")
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<"performance" | "details" | "provenance">("performance")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([fetchModels(), fetchRiskModels()])
      .then(([vision, risk]) => {
        setVisionModels(vision)
        setRiskModels(risk)
        if (vision.length > 0) setSelectedKey(`vision:${vision[0].id}`)
        else if (risk.length > 0) setSelectedKey(`risk:${risk[0].id}`)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err)))
  }, [])

  const entries: RegistryEntry[] = useMemo(() => {
    const list: RegistryEntry[] = []
    ;(visionModels ?? []).forEach((m) =>
      list.push({
        kind: "vision",
        id: m.id,
        title: m.title,
        modality: m.modality,
        architecture: m.architecture,
        primaryMetric: `${percent(m.metrics.accuracy)} Acc · ${percent(m.metrics.macroF1)} F1`,
        auc: m.metrics.auc,
        trainedAt: m.training.trainedAt,
        route: toolRoutes[m.id] ?? "/imaging",
        card: m,
      }),
    )
    riskModels.forEach((r) =>
      list.push({
        kind: "risk",
        id: r.id,
        title: r.title,
        modality: "Clinical Tabular",
        architecture: r.model.type,
        primaryMetric: `${r.metrics.auc.toFixed(3)} AUC · ${r.metrics.brier.toFixed(3)} Brier`,
        auc: r.metrics.auc,
        trainedAt: r.trainedAt,
        route: riskRoutes[r.id] ?? "/risk",
        card: r,
      }),
    )
    return list
  }, [visionModels, riskModels])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return entries.filter((e) => {
      if (category !== "all" && e.kind !== category) return false
      if (!q) return true
      return (
        e.title.toLowerCase().includes(q) ||
        e.modality.toLowerCase().includes(q) ||
        e.architecture.toLowerCase().includes(q)
      )
    })
  }, [entries, category, query])

  const selected = useMemo(
    () => entries.find((e) => `${e.kind}:${e.id}` === selectedKey) ?? filtered[0] ?? null,
    [entries, selectedKey, filtered],
  )

  const summary = useMemo(() => {
    const v = visionModels ?? []
    const totalTest =
      v.reduce((sum, m) => sum + m.dataset.splits.test, 0) +
      riskModels.reduce((sum, r) => sum + r.splits.test, 0)
    const meanAuc =
      entries.length > 0 ? (entries.reduce((sum, e) => sum + e.auc, 0) / entries.length).toFixed(3) : null
    const onnxMb =
      v.length > 0 ? `${(v.reduce((sum, m) => sum + m.onnxBytes, 0) / 1e6).toFixed(1)} MB` : null
    return { total: entries.length, totalTest, meanAuc, onnxMb }
  }, [visionModels, riskModels, entries])

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Stats + Hero */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="flex flex-col justify-between gap-5 xl:col-span-7">
          <PageHeader
            title="Model"
            accentTitle="Registry"
            subtitle="Complete inventory of every local ONNX imaging and logistic risk model running inside EIR, with held-out evaluation metrics and dataset provenance."
          />

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <StatCard
              icon={Layers}
              label="Active Models"
              value={visionModels ? summary.total : null}
              hint={visionModels ? `${visionModels.length} img · ${riskModels.length} risk` : undefined}
              tone="indigo"
            />
            <StatCard icon={Sparkles} label="Mean ROC AUC" value={summary.meanAuc} tone="violet" />
            <StatCard
              icon={Database}
              label="Held-Out Eval"
              value={visionModels ? summary.totalTest.toLocaleString() : null}
              tone="azure"
            />
            <StatCard icon={Cpu} label="ONNX Footprint" value={summary.onnxMb} tone="emerald" />
          </div>
        </div>

        <div className="xl:col-span-5">
          <HeroBanner
            title="Clinical AI Model Registry"
            description="Inspect model architectures, confusion matrices, calibration plots, and training splits — all evaluated locally on unseen test partitions."
            image="/assets/eir/hero-models.webp"
            badge="Transparent Evaluation Cards"
            compact
            className="h-full"
          />
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {error}
        </div>
      )}

      {!visionModels && !error && (
        <div className="eir-card flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          Loading model registry...
        </div>
      )}

      {visionModels && (
        <>
          {/* Filterable Models Table */}
          <section className="eir-card p-5 space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/80 p-1">
                {[
                  { id: "all" as const, label: `All Models (${entries.length})` },
                  { id: "vision" as const, label: `Imaging (${visionModels.length})` },
                  { id: "risk" as const, label: `Risk (${riskModels.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      category === tab.id ? "eir-nav-active" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter models by name or modality..."
                  className="h-9 rounded-xl bg-white/90 pl-9 text-xs dark:bg-[#0D132B]"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead>
                  <tr className="border-b border-border/80 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <th className="pb-2.5 pr-4">Model Name</th>
                    <th className="pb-2.5 pr-4">Category</th>
                    <th className="pb-2.5 pr-4">Modality / Type</th>
                    <th className="pb-2.5 pr-4">Status</th>
                    <th className="pb-2.5 pr-4">Held-Out Test Metrics</th>
                    <th className="pb-2.5 pr-4">Trained</th>
                    <th className="pb-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {filtered.map((entry) => {
                    const key = `${entry.kind}:${entry.id}`
                    const isSelected = selected && `${selected.kind}:${selected.id}` === key
                    return (
                      <tr
                        key={key}
                        onClick={() => {
                          setSelectedKey(key)
                          setDetailTab("performance")
                        }}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-[#EEF0FF] dark:bg-[#1E2558]" : "hover:bg-muted/40"
                        }`}
                      >
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                                isSelected
                                  ? "eir-nav-active"
                                  : "bg-[#EEF0FF] text-primary dark:bg-[#232A61]"
                              }`}
                            >
                              {entry.kind === "vision" ? (
                                <Layers className="h-4 w-4" />
                              ) : (
                                <ShieldCheck className="h-4 w-4" />
                              )}
                            </span>
                            <span className="font-display font-bold text-foreground">{entry.title}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge tone={entry.kind === "vision" ? "info" : "prototype"}>
                            {entry.kind === "vision" ? "Imaging" : "Risk"}
                          </StatusBadge>
                        </td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {entry.modality} · {entry.architecture}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge tone="normal" dot>Local Ready</StatusBadge>
                        </td>
                        <td className="py-3 pr-4 text-xs font-semibold tabular-nums text-foreground">
                          {entry.primaryMetric}
                        </td>
                        <td className="py-3 pr-4 text-xs tabular-nums text-muted-foreground">{entry.trainedAt}</td>
                        <td className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <Link
                            to={entry.route}
                            className="inline-flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1 text-xs font-semibold text-primary hover:bg-[#DFE3FF] dark:hover:bg-[#26306B]"
                          >
                            Open <ArrowRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Selected Model Detailed Inspector */}
          {selected && (
            <section className="eir-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-display text-xl font-extrabold text-foreground">{selected.title}</h2>
                    <StatusBadge tone="normal" dot>Held-Out Test Evaluated</StatusBadge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {selected.modality} · {selected.architecture} · Trained {selected.trainedAt}
                  </p>
                </div>

                <Link
                  to={selected.route}
                  className="eir-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
                >
                  Open in Workspace <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Explicit Distinction Notice */}
              <div className="flex items-center gap-2 rounded-xl border border-[#DCE0FA] bg-[#F5F6FF] px-3.5 py-2 text-xs text-[#2B31A8] dark:border-[#2C366B] dark:bg-[#141A3B] dark:text-[#C7C9FF]">
                <Info className="h-4 w-4 shrink-0" />
                <span>
                  Metrics below reflect <strong>aggregate held-out test-set performance</strong> on public benchmark splits, which is distinct from an individual case&apos;s prediction probability.
                </span>
              </div>

              {/* Detail Tabs */}
              <div className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/80 p-1 w-fit">
                {[
                  { id: "performance" as const, label: "Evaluation & Visuals" },
                  {
                    id: "details" as const,
                    label: selected.kind === "vision" ? "Per-Class Breakdown" : "Model Inputs",
                  },
                  { id: "provenance" as const, label: "Dataset & Specs" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDetailTab(tab.id)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      detailTab === tab.id ? "eir-nav-active" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* VISION MODEL DETAILS */}
              {selected.kind === "vision" && (
                <>
                  {detailTab === "performance" && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      <div className="space-y-5 lg:col-span-6">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {[
                            { label: "Accuracy", value: percent(selected.card.metrics.accuracy) },
                            { label: "Balanced Acc.", value: percent(selected.card.metrics.balancedAccuracy) },
                            { label: "Macro F1", value: percent(selected.card.metrics.macroF1) },
                            { label: "ROC AUC", value: selected.card.metrics.auc.toFixed(3) },
                          ].map((tile) => (
                            <div key={tile.label} className="rounded-xl border border-border bg-muted/35 p-3 text-center">
                              <p className="text-[11px] font-medium text-muted-foreground">{tile.label}</p>
                              <p className="mt-1 font-display text-lg font-extrabold tabular-nums text-foreground">
                                {tile.value}
                              </p>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-2">
                          <h3 className="font-display text-sm font-bold text-foreground">
                            Validation Balanced Accuracy by Epoch
                          </h3>
                          <div className="rounded-2xl border border-border bg-muted/20 p-3">
                            <ResponsiveContainer width="100%" height={190}>
                              <LineChart
                                data={selected.card.training.history}
                                margin={{ left: -16, right: 8, top: 8, bottom: 0 }}
                              >
                                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgba(130, 140, 195, 0.2)" />
                                <XAxis dataKey="epoch" tickLine={false} axisLine={false} fontSize={11} stroke="#747DA3" />
                                <YAxis
                                  domain={[0, 1]}
                                  ticks={[0, 0.25, 0.5, 0.75, 1]}
                                  tickFormatter={(v) => `${Math.round(v * 100)}%`}
                                  tickLine={false}
                                  axisLine={false}
                                  fontSize={11}
                                  stroke="#747DA3"
                                />
                                <Tooltip
                                  formatter={(v: number) => [percent(v), "Val Balanced Acc."]}
                                  labelFormatter={(e) => `Epoch ${e}`}
                                />
                                <Line
                                  dataKey="valBalancedAccuracy"
                                  stroke="#5B52EC"
                                  strokeWidth={2.4}
                                  dot={false}
                                  isAnimationActive={false}
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 lg:col-span-6">
                        <h3 className="font-display text-sm font-bold text-foreground">
                          Test-Set Confusion Matrix ({selected.card.dataset.splits.test.toLocaleString()} images)
                        </h3>
                        <div className="rounded-2xl border border-border bg-muted/20 p-4">
                          <ConfusionMatrix
                            matrix={selected.card.metrics.confusionMatrix}
                            classes={selected.card.classes.map((c) => c.name)}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {detailTab === "details" && (
                    <div className="overflow-x-auto rounded-2xl border border-border">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-muted/60 text-muted-foreground">
                          <tr>
                            <th className="px-4 py-2.5 font-semibold">Class</th>
                            <th className="px-4 py-2.5 font-semibold">Clinical Description</th>
                            <th className="px-4 py-2.5 text-right font-semibold">Precision</th>
                            <th className="px-4 py-2.5 text-right font-semibold">Recall</th>
                            <th className="px-4 py-2.5 text-right font-semibold">F1 Score</th>
                            <th className="px-4 py-2.5 text-right font-semibold">Support</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {selected.card.metrics.perClass.map((row, idx) => (
                            <tr key={row.name}>
                              <td className="px-4 py-2.5 font-semibold text-foreground">{row.name}</td>
                              <td className="px-4 py-2.5 text-muted-foreground">
                                {selected.card.classes[idx]?.description ?? "—"}
                              </td>
                              <td className="px-4 py-2.5 text-right tabular-nums">{percent(row.precision)}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums">{percent(row.recall)}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums font-semibold">{percent(row.f1)}</td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">{row.support}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {detailTab === "provenance" && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <dl className="space-y-2.5 rounded-2xl border border-border bg-muted/25 p-4 text-xs">
                        <div className="flex justify-between gap-4">
                          <dt className="font-semibold text-muted-foreground">Architecture</dt>
                          <dd className="font-medium text-foreground">{selected.card.architecture}</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="font-semibold text-muted-foreground">Parameters</dt>
                          <dd className="tabular-nums text-foreground">{(selected.card.parameters / 1e6).toFixed(2)}M</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="font-semibold text-muted-foreground">ONNX Artifact Size</dt>
                          <dd className="tabular-nums text-foreground">{(selected.card.onnxBytes / 1e6).toFixed(1)} MB</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="font-semibold text-muted-foreground">Input Resolution</dt>
                          <dd className="tabular-nums text-foreground">
                            {selected.card.input.size} × {selected.card.input.size} px
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="font-semibold text-muted-foreground">Training Compute</dt>
                          <dd className="text-foreground">
                            {selected.card.training.epochs} epochs in {formatDuration(selected.card.training.seconds)} on{" "}
                            {selected.card.training.device}
                          </dd>
                        </div>
                      </dl>

                      <dl className="space-y-2.5 rounded-2xl border border-border bg-muted/25 p-4 text-xs">
                        <div className="flex justify-between gap-4">
                          <dt className="font-semibold text-muted-foreground">Dataset</dt>
                          <dd>
                            <a
                              href={selected.card.dataset.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                            >
                              {selected.card.dataset.name} <ExternalLink className="h-3 w-3" />
                            </a>
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="font-semibold text-muted-foreground">License</dt>
                          <dd className="text-foreground">{selected.card.dataset.license}</dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="font-semibold text-muted-foreground">Splits (Train / Val / Test)</dt>
                          <dd className="tabular-nums text-foreground">
                            {selected.card.dataset.splits.train.toLocaleString()} /{" "}
                            {selected.card.dataset.splits.val.toLocaleString()} /{" "}
                            {selected.card.dataset.splits.test.toLocaleString()}
                          </dd>
                        </div>
                        <div className="pt-1">
                          <dt className="font-semibold text-muted-foreground">Citation</dt>
                          <dd className="mt-1 leading-relaxed text-foreground/85">{selected.card.dataset.citation}</dd>
                        </div>
                      </dl>
                    </div>
                  )}
                </>
              )}

              {/* RISK MODEL DETAILS */}
              {selected.kind === "risk" && (
                <>
                  {detailTab === "performance" && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      <div className="space-y-4 lg:col-span-6">
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                          {[
                            { label: "ROC AUC", value: selected.card.metrics.auc.toFixed(3) },
                            { label: "Brier Score", value: selected.card.metrics.brier.toFixed(3) },
                            { label: "Sensitivity", value: percent(selected.card.metrics.sensitivity) },
                            { label: "Specificity", value: percent(selected.card.metrics.specificity) },
                          ].map((tile) => (
                            <div key={tile.label} className="rounded-xl border border-border bg-muted/35 p-3 text-center">
                              <p className="text-[11px] font-medium text-muted-foreground">{tile.label}</p>
                              <p className="mt-1 font-display text-lg font-extrabold tabular-nums text-foreground">
                                {tile.value}
                              </p>
                            </div>
                          ))}
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          <strong>Outcome:</strong> {selected.card.outcome}. Screening threshold:{" "}
                          <strong>{percent(selected.card.metrics.threshold)}</strong>. Outcome prevalence in training data:{" "}
                          <strong>{percent(selected.card.prevalence)}</strong>.
                        </p>
                      </div>

                      <div className="space-y-2 lg:col-span-6">
                        <h3 className="font-display text-sm font-bold text-foreground">
                          Held-Out Calibration Plot ({selected.card.splits.test.toLocaleString()} patients)
                        </h3>
                        <div className="rounded-2xl border border-border bg-muted/20 p-3">
                          <ResponsiveContainer width="100%" height={190}>
                            <ScatterChart margin={{ left: -14, right: 10, top: 8, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(130, 140, 195, 0.2)" />
                              <XAxis
                                type="number"
                                dataKey="predicted"
                                domain={[0, 1]}
                                tickFormatter={(v) => `${Math.round(v * 100)}%`}
                                fontSize={11}
                                stroke="#747DA3"
                              />
                              <YAxis
                                type="number"
                                dataKey="observed"
                                domain={[0, 1]}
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
                              />
                              <Tooltip formatter={(v: number) => percent(v)} />
                              <Scatter data={selected.card.metrics.calibration} fill="#5B52EC" isAnimationActive={false} />
                            </ScatterChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>
                  )}

                  {detailTab === "details" && (
                    <div className="overflow-x-auto rounded-2xl border border-border">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-muted/60 text-muted-foreground">
                          <tr>
                            <th className="px-4 py-2.5 font-semibold">Feature</th>
                            <th className="px-4 py-2.5 font-semibold">Type</th>
                            <th className="px-4 py-2.5 font-semibold">Range / Categories</th>
                            <th className="px-4 py-2.5 text-right font-semibold">Default</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {selected.card.features.map((f) => (
                            <tr key={f.key}>
                              <td className="px-4 py-2.5 font-semibold text-foreground">{f.label}</td>
                              <td className="px-4 py-2.5 capitalize text-muted-foreground">{f.type}</td>
                              <td className="px-4 py-2.5 text-muted-foreground">
                                {f.type === "number"
                                  ? `${f.min}–${f.max} ${f.unit}`
                                  : f.options.map((o) => o.label).join(", ")}
                              </td>
                              <td className="px-4 py-2.5 text-right tabular-nums text-foreground">
                                {String(f.default)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {detailTab === "provenance" && (
                    <dl className="space-y-2.5 rounded-2xl border border-border bg-muted/25 p-4 text-xs">
                      <div className="flex justify-between gap-4">
                        <dt className="font-semibold text-muted-foreground">Model Family</dt>
                        <dd className="text-foreground">{selected.card.model.type}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="font-semibold text-muted-foreground">Dataset</dt>
                        <dd>
                          <a
                            href={selected.card.dataset.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                          >
                            {selected.card.dataset.name} <ExternalLink className="h-3 w-3" />
                          </a>
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="font-semibold text-muted-foreground">License</dt>
                        <dd className="text-foreground">{selected.card.dataset.license}</dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="font-semibold text-muted-foreground">Train / Test Split</dt>
                        <dd className="tabular-nums text-foreground">
                          {selected.card.splits.train.toLocaleString()} train /{" "}
                          {selected.card.splits.test.toLocaleString()} held-out test
                        </dd>
                      </div>
                      <div className="pt-1">
                        <dt className="font-semibold text-muted-foreground">Citation</dt>
                        <dd className="mt-1 leading-relaxed text-foreground/85">{selected.card.dataset.citation}</dd>
                      </div>
                    </dl>
                  )}
                </>
              )}
            </section>
          )}
        </>
      )}
    </div>
  )
}
