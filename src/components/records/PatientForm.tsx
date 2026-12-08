import { useState, type FormEvent } from "react"

import { Input } from "@/components/ui/input"
import { errorMessage } from "@/lib/api"
import type { Patient, PatientFields, Sex } from "@/lib/recordsApi"

type Props = {
  initial?: Patient
  submitLabel: string
  onSubmit: (fields: PatientFields) => Promise<void>
  onCancel: () => void
}

const sexOptions: { value: Sex; label: string }[] = [
  { value: "F", label: "Female" },
  { value: "M", label: "Male" },
  { value: "X", label: "Other" },
]

export default function PatientForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? "")
  const [mrn, setMrn] = useState(initial?.mrn ?? "")
  const [birthYear, setBirthYear] = useState(initial?.birthYear?.toString() ?? "")
  const [sex, setSex] = useState<Sex | null>(initial?.sex ?? null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSubmit({
        name,
        mrn: mrn.trim() || null,
        birthYear: birthYear ? Number(birthYear) : null,
        sex,
      })
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-3.5 rounded-2xl border border-[#DCE0FA] bg-[#F5F7FF] p-4 dark:border-[#2C366B] dark:bg-[#141A3B]"
    >
      <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Full Name
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          maxLength={120}
          placeholder="e.g. Nadia Benali"
          className="mt-1.5 rounded-xl bg-white dark:bg-[#0D132B]"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          MRN / ID
          <Input
            value={mrn}
            onChange={(e) => setMrn(e.target.value)}
            maxLength={40}
            placeholder="EIR-10042"
            className="mt-1.5 rounded-xl bg-white dark:bg-[#0D132B]"
          />
        </label>
        <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Birth Year
          <Input
            type="number"
            min={1900}
            max={new Date().getFullYear()}
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value)}
            placeholder="1974"
            className="mt-1.5 rounded-xl bg-white dark:bg-[#0D132B]"
          />
        </label>
      </div>

      <div>
        <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sex</span>
        <div className="mt-1.5 flex gap-2">
          {sexOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setSex(sex === option.value ? null : option.value)}
              className={`rounded-full border px-3.5 py-1 text-xs font-medium transition ${
                sex === option.value
                  ? "eir-nav-active border-transparent"
                  : "border-border bg-white text-foreground hover:border-primary/50 dark:bg-[#0D132B]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}

      <div className="flex justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition hover:bg-secondary hover:text-foreground"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={busy}
          className="eir-gradient-btn rounded-xl px-4 py-1.5 text-sm font-semibold disabled:opacity-60"
        >
          {submitLabel}
        </button>
      </div>
    </form>
  )
}
