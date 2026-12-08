import { useEffect, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Check, Loader2, Save } from "lucide-react"

import { errorMessage } from "@/lib/api"
import { listPatients, saveAnalysis, type NewAnalysis, type Patient } from "@/lib/recordsApi"
import { useEir } from "@/context/EirContext"

type Props = {
  build: () => Promise<NewAnalysis>
  resultKey: string
}

export default function SaveAnalysis({ build, resultKey }: Props) {
  const [searchParams] = useSearchParams()
  const { refreshAlerts } = useEir()
  const [patients, setPatients] = useState<Patient[]>([])
  const [patientId, setPatientId] = useState<number | null>(() => Number(searchParams.get("patient")) || null)
  const [note, setNote] = useState("")
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listPatients().then(setPatients).catch((err) => setError(errorMessage(err)))
  }, [])

  useEffect(() => {
    setState("idle")
    setError(null)
  }, [resultKey])

  const save = async () => {
    setState("saving")
    setError(null)
    try {
      await saveAnalysis({ ...(await build()), patientId, note })
      setState("saved")
      refreshAlerts()
    } catch (err) {
      setError(errorMessage(err))
      setState("idle")
    }
  }

  if (state === "saved") {
    return (
      <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-200">
        <span className="flex items-center gap-2 font-medium">
          <Check className="h-4 w-4" />
          Saved to {patientId ? patients.find((p) => p.id === patientId)?.name : "Analysis History"}
        </span>
        <Link
          to={patientId ? `/patients?selected=${patientId}` : "/history"}
          className="font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
        >
          View record →
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[#DCE0FA] bg-[#F6F7FF]/90 p-4 dark:border-[#2A3468] dark:bg-[#141A3C]">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Save to Patient Record</p>
      </div>
      <select
        value={patientId ?? ""}
        onChange={(e) => setPatientId(e.target.value ? Number(e.target.value) : null)}
        className="w-full rounded-xl border border-input bg-white px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/20 dark:bg-[#0E1430]"
      >
        <option value="">No patient (save to history only)</option>
        {patients.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.mrn ? ` · MRN ${p.mrn}` : ""}
          </option>
        ))}
      </select>
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Clinical note or impression (optional)..."
        rows={2}
        maxLength={2000}
        className="w-full resize-none rounded-xl border border-input bg-white px-3 py-2 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/20 dark:bg-[#0E1430]"
      />
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
      <button
        type="button"
        onClick={save}
        disabled={state === "saving"}
        className="eir-gradient-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
      >
        {state === "saving" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {patientId ? "Save to Patient Record" : "Save to Analysis History"}
      </button>
    </div>
  )
}
