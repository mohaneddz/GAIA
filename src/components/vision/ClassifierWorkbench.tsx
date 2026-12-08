import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Columns2,
  Eye,
  History,
  ImageUp,
  Info,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from "lucide-react"
import { Link } from "react-router-dom"

import { StatusBadge } from "@/components/eir/StatusBadge"
import ConfusionMatrix from "@/components/vision/ConfusionMatrix"
import AnalysisList from "@/components/records/AnalysisList"
import SaveAnalysis from "@/components/records/SaveAnalysis"
import { errorMessage } from "@/lib/api"
import { listAnalyses, makeThumbnail, type Analysis } from "@/lib/recordsApi"
import {
  fetchModel,
  percent,
  predictFile,
  predictSample,
  sampleUrl,
  type ModelCard,
  type Prediction,
} from "@/lib/visionApi"

const LOW_CONFIDENCE = 0.6

type Selection = { imageUrl: string; trueLabel: number | null; name: string }

type Props = {
  modelId: string
  useFor?: ReactNode[]
  limits?: ReactNode[]
}

export default function ClassifierWorkbench({ modelId, useFor = [], limits = [] }: Props) {
  const [card, setCard] = useState<ModelCard | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [prediction, setPrediction] = useState<Prediction | null>(null)
  const [running, setRunning] = useState(false)
  const [runError, setRunError] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<"compare" | "heatmap" | "original">("compare")
  const [activeTab, setActiveTab] = useState<"analysis" | "metrics" | "guidance" | "history">("analysis")
  const [recentHistory, setRecentHistory] = useState<Analysis[] | null>(null)
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const uploadUrl = useRef<string | null>(null)

  useEffect(() => {
    setCard(null)
    setSelection(null)
    setPrediction(null)
    setRunError(null)
    setLoadError(null)
    setActiveTab("analysis")

    fetchModel(modelId)
      .then(setCard)
      .catch((err) => setLoadError(errorMessage(err)))

    listAnalyses({ model: modelId, limit: 12 })
      .then(setRecentHistory)
      .catch(() => setRecentHistory([]))

    return () => {
      if (uploadUrl.current) URL.revokeObjectURL(uploadUrl.current)
    }
  }, [modelId])

  const run = async (next: Selection, request: () => Promise<Prediction>) => {
    setSelection(next)
    setPrediction(null)
    setRunError(null)
    setRunning(true)
    try {
      setPrediction(await request())
    } catch (err) {
      setRunError(err instanceof Error ? err.message : "Prediction failed")
    } finally {
      setRunning(false)
    }
  }

  const runFile = (file: File) => {
    if (uploadUrl.current) URL.revokeObjectURL(uploadUrl.current)
    uploadUrl.current = URL.createObjectURL(file)
    run({ imageUrl: uploadUrl.current, trueLabel: null, name: file.name }, () => predictFile(modelId, file))
  }

  const runSample = (file: string, label: number) =>
    run({ imageUrl: sampleUrl(modelId, file), trueLabel: label, name: file }, () => predictSample(modelId, file))

  if (loadError) {
    return (
      <div className="eir-card p-10 text-center text-sm text-muted-foreground">
        {loadError}
      </div>
    )
  }

  if (!card) {
    return (
      <div className="eir-card flex items-center justify-center gap-2.5 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-primary" />
        Loading {modelId} model card...
      </div>
    )
  }

  const classNames = card.classes.map((c) => c.name)
  const top = prediction ? prediction.probabilities[prediction.predicted] : null
  const ranked = prediction ? [...prediction.probabilities].sort((a, b) => b.probability - a.probability) : []
  const topStats = prediction ? card.metrics.perClass[prediction.predicted] : null

  return (
    <div className="eir-card p-5 sm:p-6 space-y-6">
      {/* Workbench Header + Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-extrabold text-foreground">{card.title}</h2>
            <StatusBadge tone="normal" dot>
              {card.architecture} · ONNX
            </StatusBadge>
          </div>
          <p className="text-xs text-muted-foreground">
            {card.modality} · {card.classes.length} classes · {card.input.size}×{card.input.size} input ·{" "}
            {card.dataset.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/80 p-1">
          {[
            { id: "analysis" as const, label: "Analysis" },
            { id: "metrics" as const, label: "Performance & Matrix" },
            { id: "guidance" as const, label: "Use & Limits" },
            { id: "history" as const, label: `Saved (${recentHistory?.length ?? 0})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === tab.id ? "eir-nav-active" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: PRIMARY ANALYSIS WORKSPACE */}
      {activeTab === "analysis" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left: Upload + Original / CAM Heatmap Comparison + Test Samples */}
          <div className="space-y-5 xl:col-span-7">
            {/* View mode toolbar when a prediction exists */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="eir-gradient-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                >
                  <ImageUp className="h-3.5 w-3.5" />
                  Upload Image
                </button>
                {selection && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelection(null)
                      setPrediction(null)
                      setRunError(null)
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground dark:bg-[#0D132B]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>

              {prediction && (
                <div className="flex items-center gap-1 rounded-xl bg-muted/80 p-1">
                  {[
                    { id: "compare" as const, label: "Side-by-Side", icon: Columns2 },
                    { id: "heatmap" as const, label: "CAM Only", icon: Sparkles },
                    { id: "original" as const, label: "Original", icon: Eye },
                  ].map((v) => {
                    const Icon = v.icon
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setViewMode(v.id)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          viewMode === v.id
                            ? "bg-white text-primary shadow-2xs dark:bg-[#1D2554] dark:text-white"
                            : "text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        {v.label}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/bmp,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) runFile(file)
                e.target.value = ""
              }}
            />

            {/* Image Dropzone / Comparison Viewport */}
            {!selection ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInput.current?.click()}
                onKeyDown={(e) => e.key === "Enter" && fileInput.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragging(true)
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragging(false)
                  const file = e.dataTransfer.files[0]
                  if (file) runFile(file)
                }}
                className={`flex min-h-[290px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition ${
                  dragging
                    ? "border-primary bg-[#EEF0FF]/70 dark:bg-[#1D2454]/60"
                    : "border-[#CBD2FA] bg-[#F7F8FF] hover:border-primary/70 dark:border-[#2C366B] dark:bg-[#0E1430]"
                }`}
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF0FF] text-primary dark:bg-[#232A61]">
                  <ImageUp className="h-7 w-7" />
                </div>
                <div className="space-y-1">
                  <p className="font-display text-base font-bold text-foreground">
                    Drop a {card.modality.toLowerCase()} image or click to browse
                  </p>
                  <p className="text-xs text-muted-foreground">
                    PNG, JPEG, BMP, or WebP up to 10 MB · Resized to {card.input.size}×{card.input.size} for local ONNX inference
                  </p>
                </div>
              </div>
            ) : (
              <div
                className={`grid gap-4 ${
                  prediction && viewMode === "compare" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
                }`}
              >
                {(viewMode === "compare" || viewMode === "original" || !prediction) && (
                  <div className="relative overflow-hidden rounded-2xl border border-[#242D5C] bg-[#0B0F24]">
                    <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-[11px] font-semibold text-[#C7C9FF]">
                      <span>Original Image</span>
                      <span className="truncate max-w-[160px] text-white/60">{selection.name}</span>
                    </div>
                    <div className="relative flex aspect-square max-h-[340px] w-full items-center justify-center p-2">
                      <img
                        src={selection.imageUrl}
                        alt="Original medical image"
                        className="h-full w-full object-contain"
                      />
                      {running && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#0B0F24]/70 text-white backdrop-blur-xs">
                          <Loader2 className="h-7 w-7 animate-spin text-[#7C5CFF]" />
                          <span className="text-xs font-medium">Running ONNX inference...</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {prediction && (viewMode === "compare" || viewMode === "heatmap") && (
                  <div className="relative overflow-hidden rounded-2xl border border-[#3B42A8] bg-[#0B0F24]">
                    <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2 text-[11px] font-semibold text-[#C7C9FF]">
                      <span>CAM Attention Attribution</span>
                      <span className="text-[#8E9BFF]">Model Focus</span>
                    </div>
                    <div className="flex aspect-square max-h-[340px] w-full items-center justify-center p-2">
                      <img
                        src={prediction.heatmap}
                        alt="Class activation map attention visualization"
                        className="h-full w-full object-contain"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Explainability Note */}
            <div className="flex items-start gap-2.5 rounded-2xl border border-[#DCE0FA] bg-[#F5F6FF] p-3.5 text-xs leading-relaxed text-[#2D357A] dark:border-[#2A3468] dark:bg-[#13193A] dark:text-[#C7C9FF]">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#7C5CFF]" />
              <p>
                <strong>About CAM Heatmaps:</strong> The Class Activation Map highlights image regions that most influenced the model&apos;s predicted class. It is a spatial <em>model attention attribution</em> visualization — not confirmed lesion segmentation or boundary measurement.
              </p>
            </div>

            {/* Held-Out Test Sample Picker */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Held-out Test Samples (unseen during training)
                </p>
                <span className="text-[11px] text-muted-foreground">{card.samples.length} samples</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {card.samples.map((sample) => (
                  <button
                    key={sample.file}
                    type="button"
                    onClick={() => runSample(sample.file, sample.label)}
                    title={`Ground truth: ${classNames[sample.label]}`}
                    className={`group w-[78px] overflow-hidden rounded-xl border bg-white text-left transition hover:-translate-y-0.5 hover:shadow-md dark:bg-[#141A3B] ${
                      selection?.name === sample.file
                        ? "border-primary ring-2 ring-primary/40"
                        : "border-border"
                    }`}
                  >
                    <img
                      src={sampleUrl(modelId, sample.file)}
                      alt={classNames[sample.label]}
                      className="h-[68px] w-full object-cover"
                    />
                    <span className="block truncate px-1.5 py-1 text-[10px] font-medium text-foreground/80">
                      {classNames[sample.label]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Classification Result, Probabilities & Save to Record */}
          <div className="space-y-5 xl:col-span-5">
            {runError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {runError}
              </div>
            )}

            {!prediction && !runError && (
              <div className="flex min-h-[290px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/25 p-8 text-center">
                <Info className="mb-2.5 h-7 w-7 text-primary/60" />
                <p className="font-display text-base font-bold text-foreground">
                  {running ? "Evaluating image..." : "Ready for Classification"}
                </p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  Upload an image or select one of the held-out test samples on the left to inspect class probabilities and CAM attention attribution.
                </p>
              </div>
            )}

            {prediction && top && topStats && (
              <>
                {/* Top Prediction Card */}
                <div className="rounded-2xl border border-[#D4D9FB] bg-gradient-to-br from-[#F4F6FF] to-white p-5 dark:border-[#303B78] dark:from-[#161D45] dark:to-[#111632]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Top Predicted Class
                      </p>
                      <h3 className="mt-1 font-display text-2xl font-extrabold text-foreground">{top.name}</h3>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-2xl font-extrabold tabular-nums eir-text-gradient">
                        {percent(top.probability)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">confidence</p>
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                    {card.classes[prediction.predicted].description}
                  </p>

                  {selection?.trueLabel !== null && selection?.trueLabel !== undefined && (
                    <div
                      className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                        selection.trueLabel === prediction.predicted
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                          : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                      }`}
                    >
                      {selection.trueLabel === prediction.predicted ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      Test-set ground truth: {classNames[selection.trueLabel]}
                    </div>
                  )}
                </div>

                {top.probability < LOW_CONFIDENCE && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      <strong>Low confidence:</strong> Probability is split across multiple classes. Treat this prediction as inconclusive.
                    </span>
                  </div>
                )}

                {/* Class Probability Distribution */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Class Probability Distribution
                  </h4>
                  <ul className="space-y-2.5">
                    {ranked.map((entry, idx) => (
                      <li key={entry.name} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className={idx === 0 ? "font-bold text-foreground" : "font-medium text-foreground/80"}>
                            {entry.name}
                          </span>
                          <span className="font-semibold tabular-nums text-foreground">
                            {percent(entry.probability)}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              idx === 0
                                ? "bg-gradient-to-r from-[#4349DF] to-[#7C5CFF]"
                                : "bg-[#B6BEFF] dark:bg-[#3A4485]"
                            }`}
                            style={{ width: `${Math.max(2, entry.probability * 100)}%` }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Test-Set Context for Predicted Class */}
                <p className="flex items-start gap-2 rounded-xl bg-muted/50 p-3 text-[11px] leading-relaxed text-muted-foreground">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    Test-set evaluation context (distinct from this image&apos;s confidence): {percent(topStats.precision, 0)} precision and {percent(topStats.recall, 0)} recall for &ldquo;{top.name}&rdquo; across {topStats.support} held-out test cases.
                  </span>
                </p>

                {/* Save to Patient Record */}
                {selection && (
                  <SaveAnalysis
                    resultKey={selection.imageUrl}
                    build={async () => ({
                      kind: "vision",
                      model: modelId,
                      result: prediction,
                      thumbnail: await makeThumbnail(selection.imageUrl),
                    })}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MODEL EVALUATION & CONFUSION MATRIX */}
      {activeTab === "metrics" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Accuracy", value: percent(card.metrics.accuracy) },
                { label: "Balanced Acc.", value: percent(card.metrics.balancedAccuracy) },
                { label: "Macro F1", value: percent(card.metrics.macroF1) },
                { label: "ROC AUC", value: card.metrics.auc.toFixed(3) },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-border bg-muted/35 p-3 text-center">
                  <p className="text-[11px] font-medium text-muted-foreground">{m.label}</p>
                  <p className="mt-1 font-display text-lg font-extrabold tabular-nums text-foreground">{m.value}</p>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/60 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Class</th>
                    <th className="px-3 py-2 text-right font-semibold">Precision</th>
                    <th className="px-3 py-2 text-right font-semibold">Recall</th>
                    <th className="px-3 py-2 text-right font-semibold">F1</th>
                    <th className="px-3 py-2 text-right font-semibold">Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {card.metrics.perClass.map((row) => (
                    <tr key={row.name}>
                      <td className="px-3 py-2 font-medium text-foreground">{row.name}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{percent(row.precision)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{percent(row.recall)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{percent(row.f1)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{row.support}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
              <dt className="font-semibold text-muted-foreground">Architecture</dt>
              <dd className="text-foreground">
                {card.architecture} ({(card.parameters / 1e6).toFixed(2)}M params · {(card.onnxBytes / 1e6).toFixed(1)} MB ONNX)
              </dd>
              <dt className="font-semibold text-muted-foreground">Dataset Splits</dt>
              <dd className="text-foreground">
                {card.dataset.splits.train.toLocaleString()} train / {card.dataset.splits.val.toLocaleString()} val / {card.dataset.splits.test.toLocaleString()} test
              </dd>
              <dt className="font-semibold text-muted-foreground">Provenance</dt>
              <dd className="text-foreground">
                <a href={card.dataset.url} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">
                  {card.dataset.name}
                </a>{" "}
                ({card.dataset.license}). {card.dataset.citation}.
              </dd>
            </dl>
          </div>

          <div className="space-y-3 lg:col-span-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-foreground">Held-Out Test Confusion Matrix</h3>
              <Link to="/models" className="text-xs font-semibold text-primary hover:underline">
                Full Model Registry →
              </Link>
            </div>
            <div className="rounded-2xl border border-border bg-muted/20 p-4">
              <ConfusionMatrix matrix={card.metrics.confusionMatrix} classes={classNames} />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INTENDED USE & KNOWN LIMITS */}
      {activeTab === "guidance" && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-[#D8DCFF] bg-[#F5F6FF] p-5 dark:border-[#2C366B] dark:bg-[#141A3B]">
            <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Intended Research Use
            </h3>
            <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-foreground/85">
              {useFor.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/70 p-5 dark:border-amber-800/50 dark:bg-amber-950/30">
            <h3 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-foreground">
              <ShieldAlert className="h-4 w-4 text-amber-600" /> Known Limitations
            </h3>
            <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-foreground/85">
              {limits.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 4: SAVED HISTORY FOR THIS MODALITY */}
      {activeTab === "history" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <History className="h-4 w-4 text-primary" /> Saved {card.title} results
            </p>
            <Link to={`/history?model=${modelId}`} className="text-xs font-semibold text-primary hover:underline">
              Open full archive →
            </Link>
          </div>
          <AnalysisList
            analyses={recentHistory ?? []}
            showPatient
            empty={`No saved ${card.title.toLowerCase()} analyses yet. Run an image in the Analysis tab and press Save.`}
          />
        </div>
      )}
    </div>
  )
}
