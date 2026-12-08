import { useEffect, useMemo, useState } from "react"
import { useSearchParams } from "react-router-dom"
import {
  Brain,
  ChevronRight,
  Cpu,
  Database,
  Droplets,
  Layers,
  ScanSearch,
  Sparkles,
  Stethoscope,
  Waves,
} from "lucide-react"

import { HeroBanner } from "@/components/eir/HeroBanner"
import { PageHeader } from "@/components/eir/PageHeader"
import { StatCard } from "@/components/eir/StatCard"
import ClassifierWorkbench from "@/components/vision/ClassifierWorkbench"
import { fetchStats } from "@/lib/recordsApi"
import { fetchModels, percent, type ModelCard } from "@/lib/visionApi"

type ModalityKey = "brain" | "pneumonia" | "breast" | "blood" | "skin"

type ModalityConfig = {
  id: ModalityKey
  title: string
  modalityLabel: string
  image: string
  icon: typeof Brain
  useFor: string[]
  limits: string[]
}

const MODALITIES: ModalityConfig[] = [
  {
    id: "brain",
    title: "Brain MRI",
    modalityLabel: "Modality: MRI",
    image: "/assets/eir/modality-mri.webp",
    icon: Brain,
    useFor: [
      "Sorting individual contrast-enhanced MRI slices into glioma, meningioma, pituitary tumour, or no tumour.",
      "Inspecting CAM attention attribution to check whether the model attends to the lesion, sella, or meninges.",
    ],
    limits: [
      "Operates on a single 2D slice, not a 3D volume. 'No tumour' only applies to what is visible on that slice.",
      "Does not perform segmentation, volumetric sizing, grading, or enhancement characterization.",
      "Glioma recall on the separately collected test folder is substantially lower than validation accuracy; do not use a negative call to rule out glioma.",
    ],
  },
  {
    id: "pneumonia",
    title: "Chest X-ray",
    modalityLabel: "Modality: X-ray",
    image: "/assets/eir/modality-xray.webp",
    icon: Stethoscope,
    useFor: [
      "Second-reader screening of frontal paediatric chest radiographs for pneumonia vs normal.",
      "Checking CAM attention over lung fields to verify the model is not reacting to labels or tubes.",
    ],
    limits: [
      "Trained on children aged 1 to 5 from a single hospital in Guangzhou; adult films are out-of-distribution.",
      "Does not differentiate bacterial from viral pneumonia or detect effusion, pneumothorax, or lines.",
      "Source images are 128 px, so fine interstitial detail is lost prior to inference.",
    ],
  },
  {
    id: "breast",
    title: "Breast Ultrasound",
    modalityLabel: "Modality: Ultrasound",
    image: "/assets/eir/modality-ultrasound.webp",
    icon: Waves,
    useFor: [
      "Flagging single breast ultrasound frames with malignant appearance for secondary clinician review.",
      "Comparing CAM attention attribution against the visible lesion region.",
    ],
    limits: [
      "Source dataset contains 780 images from a single centre, resulting in a small test set with wider metric variance.",
      "Normal and benign images are combined into a single class; no BI-RADS category is produced.",
      "Histopathology/biopsy, not this prototype classifier, determines malignancy.",
    ],
  },
  {
    id: "blood",
    title: "Blood Cell",
    modalityLabel: "Modality: Microscopy",
    image: "/assets/eir/modality-blood.webp",
    icon: Droplets,
    useFor: [
      "Classifying single-cell crops from stained peripheral blood smears across eight leukocyte/erythroblast classes.",
      "Spot-checking manual differentials, especially immature granulocytes and erythroblasts.",
    ],
    limits: [
      "Expects one centred single cell per image; whole-field smear photos will produce unreliable outputs.",
      "Trained on healthy donors without infection or haematological malignancy (no blasts or atypical lymphocytes).",
      "Source images are 28 px, limiting fine nuclear chromatin resolution.",
    ],
  },
  {
    id: "skin",
    title: "Skin Lesion",
    modalityLabel: "Modality: Dermoscopy",
    image: "/assets/eir/modality-skin.webp",
    icon: ScanSearch,
    useFor: [
      "Triaging dermatoscopic skin lesion images across the seven HAM10000 diagnostic categories.",
      "Surfacing meaningful probability mass on melanoma or basal cell carcinoma even when another class ranks first.",
    ],
    limits: [
      "Dermatoscopy only — smartphone photos and clinical close-ups are out-of-distribution.",
      "Roughly two-thirds of training images are benign nevi, and lighter skin phototypes dominate HAM10000.",
      "Review per-class melanoma recall in Performance & Matrix before relying on a negative result. Source resolution is 64 px.",
    ],
  },
]

const VALID_IDS = new Set<string>(MODALITIES.map((m) => m.id))

export default function Imaging({ initialModality }: { initialModality?: ModalityKey }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const paramModality = searchParams.get("modality")
  const resolved: ModalityKey =
    paramModality && VALID_IDS.has(paramModality)
      ? (paramModality as ModalityKey)
      : initialModality ?? "brain"

  const [selected, setSelected] = useState<ModalityKey>(resolved)
  const [cards, setCards] = useState<Record<string, ModelCard>>({})
  const [savedImagingCount, setSavedImagingCount] = useState<number | null>(null)

  useEffect(() => {
    setSelected(resolved)
  }, [resolved])

  useEffect(() => {
    fetchModels()
      .then((list) => setCards(Object.fromEntries(list.map((m) => [m.id, m]))))
      .catch(() => {})

    fetchStats()
      .then((s) => {
        const visionCount = s.byModel
          .filter((m) => VALID_IDS.has(m.model))
          .reduce((sum, m) => sum + m.count, 0)
        setSavedImagingCount(visionCount)
      })
      .catch(() => {})
  }, [])

  const cardList = useMemo(() => Object.values(cards), [cards])
  const totalTestImages = useMemo(
    () => cardList.reduce((sum, m) => sum + m.dataset.splits.test, 0),
    [cardList],
  )
  const meanAuc = useMemo(() => {
    if (cardList.length === 0) return null
    return (cardList.reduce((sum, m) => sum + m.metrics.auc, 0) / cardList.length).toFixed(3)
  }, [cardList])

  const activeConfig = MODALITIES.find((m) => m.id === selected) ?? MODALITIES[0]

  const selectModality = (id: ModalityKey) => {
    setSelected(id)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set("modality", id)
      return next
    })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Stats + Hero */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="flex flex-col justify-between gap-5 xl:col-span-7">
          <PageHeader
            title="Medical"
            accentTitle="Imaging"
            subtitle="Local ONNX multi-modality image classification across MRI, radiography, ultrasound, hematology microscopy, and dermoscopy."
          />

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <StatCard
              icon={Layers}
              label="Active Models"
              value={cardList.length > 0 ? `${cardList.length} / 5` : "5"}
              hint="Local ONNX"
              tone="indigo"
            />
            <StatCard
              icon={Sparkles}
              label="Mean Test AUC"
              value={meanAuc}
              tone="violet"
            />
            <StatCard
              icon={Database}
              label="Test Eval Set"
              value={totalTestImages > 0 ? totalTestImages.toLocaleString() : null}
              tone="azure"
            />
            <StatCard
              icon={Cpu}
              label="Saved Cases"
              value={savedImagingCount}
              tone="emerald"
              to="/history"
            />
          </div>
        </div>

        <div className="xl:col-span-5">
          <HeroBanner
            title="AI-Powered Medical Imaging"
            description="Five specialized neural classifiers running locally with side-by-side Class Activation Map attention heatmaps."
            image="/assets/eir/hero-imaging.webp"
            badge="5 Modalities · Local CPU/ONNX"
            compact
            className="h-full"
          />
        </div>
      </section>

      {/* Illustrated 5-Modality Selector */}
      <section aria-label="Imaging modalities" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
        {MODALITIES.map((mod) => {
          const Icon = mod.icon
          const modelCard = cards[mod.id]
          const isActive = selected === mod.id
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => selectModality(mod.id)}
              className={`group flex items-center gap-3 rounded-2xl border p-2.5 text-left transition-all duration-150 ${
                isActive
                  ? "border-[#5B52EC] bg-white shadow-[0_12px_28px_-12px_rgba(74,76,224,0.38)] ring-2 ring-[#7C5CFF]/25 dark:bg-[#171E47]"
                  : "border-border/80 bg-white/80 hover:-translate-y-0.5 hover:border-[#B6BEFF] hover:bg-white dark:bg-[#121735]"
              }`}
            >
              <img
                src={mod.image}
                alt={mod.title}
                className="h-16 w-16 shrink-0 rounded-xl object-cover shadow-xs"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Icon className={`h-3.5 w-3.5 shrink-0 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                  <p className="font-display truncate text-sm font-bold text-foreground">{mod.title}</p>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{mod.modalityLabel}</p>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {modelCard ? `Acc ${percent(modelCard.metrics.accuracy)}` : "ONNX Ready"}
                  </span>
                  <ChevronRight
                    className={`h-3.5 w-3.5 transition ${
                      isActive ? "translate-x-0.5 text-primary" : "text-muted-foreground"
                    }`}
                  />
                </div>
              </div>
            </button>
          )
        })}
      </section>

      {/* Reusable Classifier Workbench for Selected Modality */}
      <ClassifierWorkbench
        modelId={activeConfig.id}
        useFor={activeConfig.useFor}
        limits={activeConfig.limits}
      />
    </div>
  )
}
