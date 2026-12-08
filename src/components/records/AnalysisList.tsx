import { Link } from "react-router-dom"
import { AlertTriangle, Calculator, ScanSearch, Trash2 } from "lucide-react"

import { StatusBadge } from "@/components/eir/StatusBadge"
import { formatDate, routeForModel, type Analysis } from "@/lib/recordsApi"

type Props = {
  analyses: Analysis[]
  showPatient?: boolean
  onDelete?: (analysis: Analysis) => void
  empty: string
}

export default function AnalysisList({ analyses, showPatient = false, onDelete, empty }: Props) {
  if (analyses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
        <p className="max-w-sm text-sm text-muted-foreground">{empty}</p>
      </div>
    )
  }

  return (
    <ul className="divide-y divide-border/70">
      {analyses.map((analysis) => (
        <li
          key={analysis.id}
          className="group flex items-start gap-3.5 py-3.5 first:pt-1 last:pb-1 transition-colors"
        >
          {analysis.thumbnail ? (
            <img
              src={analysis.thumbnail}
              alt=""
              className="h-12 w-12 shrink-0 rounded-xl border border-border object-cover shadow-2xs"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#DCE0FA] bg-[#F2F4FF] text-primary dark:border-[#2C366C] dark:bg-[#19204A]">
              {analysis.kind === "risk" ? <Calculator className="h-5 w-5" /> : <ScanSearch className="h-5 w-5" />}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={routeForModel(analysis.model)}
                className="font-display text-sm font-bold text-foreground transition hover:text-primary"
              >
                {analysis.title}
              </Link>
              <StatusBadge tone={analysis.flagged ? "warning" : "normal"}>
                {analysis.flagged ? (
                  <span className="inline-flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3" /> Review
                  </span>
                ) : (
                  "Routine"
                )}
              </StatusBadge>
            </div>
            <p className="mt-0.5 text-sm text-foreground/85">{analysis.summary}</p>
            {analysis.note && (
              <p className="mt-1 rounded-lg bg-muted/60 px-2.5 py-1 text-xs italic text-muted-foreground">
                “{analysis.note}”
              </p>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              {formatDate(analysis.createdAt)}
              {showPatient && (
                <>
                  {" · "}
                  {analysis.patientId ? (
                    <Link to={`/patients?selected=${analysis.patientId}`} className="font-medium text-primary hover:underline">
                      {analysis.patientName}
                    </Link>
                  ) : (
                    "Unassigned"
                  )}
                </>
              )}
            </p>
          </div>

          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(analysis)}
              title="Delete this analysis"
              aria-label="Delete analysis"
              className="rounded-lg p-2 text-muted-foreground opacity-70 transition hover:bg-rose-50 hover:text-rose-600 hover:opacity-100 dark:hover:bg-rose-950/50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}
