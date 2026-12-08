import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { Brain, ChevronRight, HeartPulse } from "lucide-react"

import { HeroBanner } from "@/components/eir/HeroBanner"
import { PageHeader } from "@/components/eir/PageHeader"
import RiskCalculator from "@/components/risk/RiskCalculator"
import { fetchRiskModels, type RiskCard } from "@/lib/riskApi"

type RiskKey = "heart" | "stroke"

const RISK_WORKFLOWS: {
  id: RiskKey
  title: string
  subtitle: string
  image: string
  icon: typeof HeartPulse
  useFor: string[]
  limits: string[]
}[] = [
  {
    id: "heart",
    title: "Heart Disease Risk",
    subtitle: "Coronary artery disease probability from clinical history, vitals & exercise ECG",
    image: "/assets/eir/hero-anatomy-heart.webp",
    icon: HeartPulse,
    useFor: [
      "Estimating pre-test probability of coronary disease for a patient referred with chest pain who has completed an exercise ECG test.",
      "Inspecting exact log-odds contributions to see how ST slope, chest pain type, and exercise angina drive the estimate.",
    ],
    limits: [
      "Trained on five historical angiography referral cohorts (Cleveland, Hungary, Switzerland, Long Beach, Statlog), where baseline prevalence is much higher than in the general population.",
      "Requires exercise-test parameters and cannot score a patient without an exercise ECG.",
      "Not a replacement for clinically validated scores such as ESC pre-test probability tables.",
    ],
  },
  {
    id: "stroke",
    title: "Stroke Risk",
    subtitle: "Prior-stroke association model from age, comorbidities, glucose, BMI & smoking",
    image: "/assets/eir/card-eeg.webp",
    icon: Brain,
    useFor: [
      "Exploring how age, hypertension, heart disease, average glucose, and BMI combine in a logistic model.",
      "Demonstrating how individual risk factors shift log-odds in a low-prevalence outcome dataset.",
    ],
    limits: [
      "The public dataset records whether a stroke has already occurred, not prospective future incidence — interpret output as cross-sectional association, not a 10-year forecast.",
      "Only ~5% of records in the dataset had a stroke, so predicted probabilities are generally low and threshold sensitivity is modest.",
      "Atrial fibrillation, lipid profile, and prior TIA are absent from the dataset. Use validated tools such as CHA₂DS₂-VASc or QRISK clinically.",
    ],
  },
]

export default function Risk({ initialModel }: { initialModel?: RiskKey }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const param = searchParams.get("model")
  const resolved: RiskKey = param === "stroke" || param === "heart" ? param : initialModel ?? "heart"

  const [selected, setSelected] = useState<RiskKey>(resolved)
  const [cards, setCards] = useState<Record<string, RiskCard>>({})

  useEffect(() => {
    setSelected(resolved)
  }, [resolved])

  useEffect(() => {
    fetchRiskModels()
      .then((list) => setCards(Object.fromEntries(list.map((c) => [c.id, c]))))
      .catch(() => {})
  }, [])

  const active = RISK_WORKFLOWS.find((w) => w.id === selected) ?? RISK_WORKFLOWS[0]

  const switchModel = (id: RiskKey) => {
    setSelected(id)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set("model", id)
      return next
    })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Hero */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="flex flex-col justify-center xl:col-span-6">
          <PageHeader
            title="Risk"
            accentTitle="Prediction"
            subtitle="Structured cardiovascular and cerebrovascular logistic risk models with exact log-odds factor decomposition and test-set calibration."
          />
        </div>
        <div className="xl:col-span-6">
          <HeroBanner
            title="Dual Risk Assessment"
            description="Evaluate heart disease and stroke risk models locally, inspect which clinical inputs move the score, and link results to patient records."
            image="/assets/eir/hero-signals.webp"
            badge="Transparent Log-Odds Models"
            compact
          />
        </div>
      </section>

      {/* Two Illustrated Workflow Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {RISK_WORKFLOWS.map((wf) => {
          const Icon = wf.icon
          const isActive = selected === wf.id
          const card = cards[wf.id]
          return (
            <button
              key={wf.id}
              type="button"
              onClick={() => switchModel(wf.id)}
              className={`group flex items-center gap-4 rounded-2xl border p-3.5 text-left transition-all ${
                isActive
                  ? "border-[#5B52EC] bg-white shadow-[0_14px_30px_-14px_rgba(74,76,224,0.38)] ring-2 ring-[#7C5CFF]/25 dark:bg-[#171E47]"
                  : "border-border/80 bg-white/80 hover:-translate-y-0.5 hover:border-[#B6BEFF] dark:bg-[#121735]"
              }`}
            >
              <img
                src={wf.image}
                alt={wf.title}
                className="h-20 w-24 shrink-0 rounded-xl object-cover shadow-xs"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 shrink-0 ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                  <h2 className="font-display text-base font-bold text-foreground">{wf.title}</h2>
                </div>
                <p className="line-clamp-2 text-xs text-muted-foreground">{wf.subtitle}</p>
                {card && (
                  <p className="text-[11px] font-semibold text-primary">
                    Test ROC AUC {card.metrics.auc.toFixed(3)} · {card.features.length} clinical inputs
                  </p>
                )}
              </div>
              <ChevronRight
                className={`h-4 w-4 shrink-0 transition ${
                  isActive ? "translate-x-0.5 text-primary" : "text-muted-foreground"
                }`}
              />
            </button>
          )
        })}
      </section>

      {/* Active Risk Calculator */}
      <RiskCalculator modelId={active.id} useFor={active.useFor} limits={active.limits} />
    </div>
  )
}
