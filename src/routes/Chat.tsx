import { useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import ReactMarkdown from "react-markdown"
import {
  AlertTriangle,
  Check,
  Copy,
  FileText,
  Layers,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Send,
  Sparkles,
  Stethoscope,
  UserRound,
} from "lucide-react"

import { EirLogo } from "@/components/eir/EirLogo"
import { PageHeader } from "@/components/eir/PageHeader"
import { StatusBadge } from "@/components/eir/StatusBadge"
import { getCookie } from "@/lib/cookies"
import { ageOf, formatDate, listAnalyses, listPatients, type Analysis, type Patient } from "@/lib/recordsApi"
import { fetchHealth, sendChat } from "@/lib/signalApi"

type Message = {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: string
  failed?: boolean
}

const STORAGE_KEY = "eir_assistant_messages_v1"

const SUGGESTED_PROMPTS = [
  {
    title: "Clinical Question",
    description: "Review differential considerations or diagnostic criteria.",
    prompt: "What clinical factors help distinguish atrial fibrillation from multifocal atrial tachycardia on ECG?",
    icon: Stethoscope,
  },
  {
    title: "Interpret Results",
    description: "Discuss how to read an imaging classification or CAM heatmap.",
    prompt: "How should I interpret a Brain MRI classifier prediction together with its CAM attention heatmap and known glioma recall limits?",
    icon: Layers,
  },
  {
    title: "Risk Explanation",
    description: "Understand log-odds risk drivers and calibration.",
    prompt: "Explain how to communicate a logistic regression cardiovascular risk probability and log-odds feature contributions carefully to a patient.",
    icon: Sparkles,
  },
  {
    title: "Report Structure",
    description: "Draft a concise clinical summary note template.",
    prompt: "Help me structure a concise clinical summary note for a patient after multi-modal AI imaging and cardiovascular risk screening.",
    icon: FileText,
  },
]

const FOLLOWUP_PROMPTS = [
  "Summarize the key findings from the attached patient context.",
  "What limitations or confounders should I keep in mind?",
  "What standard clinical confirmatory workup is typically considered?",
  "Draft a concise, non-diagnostic clinical summary note.",
]

function loadSavedMessages(): Message[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
    // Graceful migration from legacy cookie if present
    const legacy = getCookie("chatMessages")
    if (legacy) {
      const parsed = JSON.parse(legacy) as { role: "user" | "assistant"; content: string; failed?: boolean }[]
      return parsed.map((m, i) => ({
        id: `migrated-${i}`,
        role: m.role,
        content: m.content,
        timestamp: "",
        failed: m.failed,
      }))
    }
  } catch {
    // ignore
  }
  return []
}

export default function Chat() {
  const [searchParams] = useSearchParams()
  const [messages, setMessages] = useState<Message[]>(loadSavedMessages)
  const [input, setInput] = useState(() => searchParams.get("prompt") ?? "")
  const [loading, setLoading] = useState(false)
  const [chatStatus, setChatStatus] = useState<"checking" | "ready" | "noKey" | "offline">("checking")
  const [showContext, setShowContext] = useState(true)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Optional real patient & saved analysis context
  const [patients, setPatients] = useState<Patient[]>([])
  const [patientId, setPatientId] = useState<string>(() => searchParams.get("patient") ?? "")
  const [patientAnalyses, setPatientAnalyses] = useState<Analysis[]>([])
  const [attachedIds, setAttachedIds] = useState<number[]>([])

  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    fetchHealth()
      .then((h) => setChatStatus(h.chat ? "ready" : "noKey"))
      .catch(() => setChatStatus("offline"))

    listPatients()
      .then(setPatients)
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!patientId) {
      setPatientAnalyses([])
      setAttachedIds([])
      return
    }
    listAnalyses({ patient: Number(patientId), limit: 10 })
      .then((list) => {
        setPatientAnalyses(list)
        setAttachedIds(list.slice(0, 3).map((a) => a.id))
      })
      .catch(() => setPatientAnalyses([]))
  }, [patientId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, loading])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)))
    } catch {
      // ignore
    }
  }, [messages])

  const selectedPatient = useMemo(
    () => patients.find((p) => String(p.id) === patientId) ?? null,
    [patients, patientId],
  )

  const contextStrings = useMemo(() => {
    const ctx: string[] = []
    if (selectedPatient) {
      const age = ageOf(selectedPatient)
      ctx.push(
        `Patient context: ${selectedPatient.name}${age ? `, ${age}y` : ""}${selectedPatient.sex ? `, ${selectedPatient.sex}` : ""}${
          selectedPatient.notes ? `. Notes: ${selectedPatient.notes.slice(0, 240)}` : ""
        }`,
      )
    }
    patientAnalyses
      .filter((a) => attachedIds.includes(a.id))
      .forEach((a) => {
        ctx.push(`${a.title}: ${a.summary}${a.flagged ? " (flagged for review)" : ""}`)
      })
    return ctx
  }, [selectedPatient, patientAnalyses, attachedIds])

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim()
    if (!text || loading || chatStatus !== "ready") return

    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    const userMessage: Message = { id: `u-${Date.now()}`, role: "user", content: text, timestamp: now }
    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    if (!overrideText) setInput("")
    setLoading(true)

    try {
      const history = nextMessages
        .filter((m) => !m.failed)
        .map(({ role, content }) => ({ role, content }))

      const reply = await sendChat(history, contextStrings)
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: reply,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
      ])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          content: `Could not complete request: ${err instanceof Error ? err.message : "unknown error"}`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          failed: true,
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const copyText = (id: string, content: string) => {
    navigator.clipboard?.writeText(content).catch(() => {})
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 1800)
  }

  const toggleAttached = (id: number) => {
    setAttachedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header Row */}
      <PageHeader
        title="EIR"
        accentTitle="Assistant"
        subtitle="Ask clinical questions, interpret saved model outputs, and structure documentation with optional patient context."
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge
              tone={chatStatus === "ready" ? "normal" : chatStatus === "checking" ? "info" : "warning"}
              dot
            >
              {chatStatus === "ready"
                ? "Assistant Ready"
                : chatStatus === "checking"
                  ? "Checking..."
                  : chatStatus === "noKey"
                    ? "GROQ_API_KEY Needed"
                    : "Server Offline"}
            </StatusBadge>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground dark:bg-[#141A3B]"
              >
                <RotateCcw className="h-3.5 w-3.5" /> New Chat
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowContext((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground transition hover:bg-secondary dark:bg-[#141A3B]"
            >
              {showContext ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
              Context
            </button>
          </div>
        }
      />

      {(chatStatus === "noKey" || chatStatus === "offline") && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {chatStatus === "noKey"
              ? "Conversational assistant is currently disabled: set GROQ_API_KEY in server/.env and restart python server/app.py."
              : "The EIR local server is not reachable. Start it with `python server/app.py` to enable EIR Assistant."}
          </span>
        </div>
      )}

      {/* Main Conversational Workspace + Optional Context Sidebar */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div
          className={`eir-card flex min-h-[620px] flex-col overflow-hidden ${
            showContext ? "xl:col-span-8" : "xl:col-span-12"
          }`}
        >
          {/* Messages Scroll Area */}
          <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
            {messages.length === 0 ? (
              <div className="space-y-6">
                {/* Illustrated Welcome Banner */}
                <div className="relative overflow-hidden rounded-2xl bg-[#0B0F24] p-6 text-white">
                  <img
                    src="/assets/eir/card-assistant-wave.webp"
                    alt=""
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-85"
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(95deg, rgba(11,15,36,0.92) 0%, rgba(20,27,74,0.72) 55%, rgba(43,49,168,0.28) 100%)",
                    }}
                  />
                  <div className="relative z-10 max-w-lg space-y-2">
                    <EirLogo size={30} inverted showTagline />
                    <h2 className="font-display pt-1 text-xl font-bold text-white">Your Clinical AI Assistant</h2>
                    <p className="text-xs leading-relaxed text-[#CBD3FF]">
                      Ask medical questions, explore model results, or attach a patient&apos;s saved imaging and risk records from the Context panel.
                    </p>
                  </div>
                </div>

                {/* Suggested Prompt Cards */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Try a suggested prompt
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {SUGGESTED_PROMPTS.map((item) => {
                      const Icon = item.icon
                      return (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => {
                            if (chatStatus === "ready") {
                              sendMessage(item.prompt)
                            } else {
                              setInput(item.prompt)
                            }
                          }}
                          className="group flex items-start gap-3 rounded-2xl border border-border bg-white/85 p-4 text-left transition hover:-translate-y-0.5 hover:border-primary/50 hover:bg-[#F5F6FF] dark:bg-[#141A3B]"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF0FF] text-primary dark:bg-[#232A61]">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-foreground group-hover:text-primary">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">{item.description}</p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "assistant" && (
                    <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#DCE0FA] bg-white shadow-2xs dark:border-[#2C366B] dark:bg-[#141A3B]">
                      <EirLogo size={20} showWordmark={false} />
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-xs ${
                      msg.role === "user"
                        ? "eir-nav-active rounded-tr-sm"
                        : msg.failed
                          ? "border border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200"
                          : "border border-border bg-white/95 text-foreground dark:bg-[#141A3B]"
                    }`}
                  >
                    {msg.role === "assistant" ? (
                      <div className="prose prose-sm max-w-none dark:prose-invert prose-headings:font-display prose-headings:text-foreground prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}

                    <div
                      className={`mt-2 flex items-center justify-between gap-4 text-[10px] ${
                        msg.role === "user" ? "text-white/75" : "text-muted-foreground"
                      }`}
                    >
                      <span>{msg.timestamp}</span>
                      {msg.role === "assistant" && !msg.failed && (
                        <button
                          type="button"
                          onClick={() => copyText(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 font-medium hover:text-primary"
                        >
                          {copiedId === msg.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          {copiedId === msg.id ? "Copied" : "Copy"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#DCE0FA] bg-white dark:border-[#2C366B] dark:bg-[#141A3B]">
                  <EirLogo size={20} showWordmark={false} />
                </div>
                <div className="flex items-center gap-1.5 rounded-2xl border border-border bg-white px-4 py-3 dark:bg-[#141A3B]">
                  <span className="h-2 w-2 rounded-full bg-[#4349DF] animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="h-2 w-2 rounded-full bg-[#7C5CFF] animate-bounce" style={{ animationDelay: "140ms" }} />
                  <span className="h-2 w-2 rounded-full bg-[#4DA8FF] animate-bounce" style={{ animationDelay: "280ms" }} />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Composer */}
          <div className="border-t border-border/80 bg-white/75 p-3.5 backdrop-blur-sm dark:bg-[#0E1430]/90 sm:px-5">
            {contextStrings.length > 0 && (
              <div className="mb-2 flex flex-wrap items-center gap-1.5 text-[11px] text-primary">
                <Sparkles className="h-3 w-3" />
                <span className="font-semibold">
                  Context attached: {selectedPatient?.name}
                  {attachedIds.length > 0 ? ` + ${attachedIds.length} saved analysis${attachedIds.length === 1 ? "" : "es"}` : ""}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault()
                    sendMessage()
                  }
                }}
                placeholder={
                  chatStatus === "ready"
                    ? "Ask a clinical question, interpret a result, or request guidance..."
                    : "Configure GROQ_API_KEY in server/.env to chat with EIR..."
                }
                className="flex-1 rounded-xl border border-input bg-white px-4 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-ring/20 dark:bg-[#141A3B]"
              />
              <button
                type="button"
                onClick={() => sendMessage()}
                disabled={loading || chatStatus !== "ready" || !input.trim()}
                className="eir-gradient-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl disabled:opacity-45"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-[10.5px] text-muted-foreground">
              EIR Assistant supports clinician decision-making and is not a substitute for independent clinical judgement.
            </p>
          </div>
        </div>

        {/* Optional Context Sidebar */}
        {showContext && (
          <aside className="flex flex-col gap-4 xl:col-span-4">
            {/* Patient Context Card */}
            <div className="eir-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
                  <UserRound className="h-4 w-4 text-primary" /> Patient Context
                </h3>
                {selectedPatient && <StatusBadge tone="info">Linked</StatusBadge>}
              </div>

              <select
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className="w-full rounded-xl border border-input bg-white px-3 py-2 text-xs font-medium text-foreground dark:bg-[#0D132B]"
              >
                <option value="">No patient context linked</option>
                {patients.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name} {p.mrn ? `· MRN ${p.mrn}` : ""}
                  </option>
                ))}
              </select>

              {selectedPatient && (
                <div className="rounded-xl border border-border/70 bg-muted/40 p-3 text-xs space-y-1">
                  <p className="font-semibold text-foreground">{selectedPatient.name}</p>
                  <p className="text-muted-foreground">
                    {[
                      selectedPatient.mrn ? `MRN ${selectedPatient.mrn}` : null,
                      ageOf(selectedPatient) !== null ? `${ageOf(selectedPatient)} yrs` : null,
                      selectedPatient.sex,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {selectedPatient.notes && (
                    <p className="line-clamp-3 pt-1 text-[11px] text-foreground/80">{selectedPatient.notes}</p>
                  )}
                </div>
              )}

              {/* Attachable Saved Analyses */}
              {selectedPatient && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Attached Saved Analyses ({attachedIds.length})
                  </p>
                  {patientAnalyses.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No saved analyses for this patient yet.</p>
                  ) : (
                    <ul className="max-h-48 space-y-1.5 overflow-y-auto">
                      {patientAnalyses.map((a) => {
                        const checked = attachedIds.includes(a.id)
                        return (
                          <li key={a.id}>
                            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border/70 bg-white/80 p-2.5 text-xs transition hover:border-primary/40 dark:bg-[#141A3B]">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleAttached(a.id)}
                                className="mt-0.5 accent-[#5B52EC]"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold text-foreground">{a.title}</p>
                                <p className="truncate text-[11px] text-muted-foreground">{a.summary}</p>
                                <p className="text-[10px] text-muted-foreground">{formatDate(a.createdAt)}</p>
                              </div>
                            </label>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Recommended Follow-ups */}
            <div className="eir-card p-5 space-y-2.5">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-foreground">
                <Sparkles className="h-4 w-4 text-primary" /> Suggested Follow-ups
              </h3>
              <div className="space-y-1.5">
                {FOLLOWUP_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => {
                      if (chatStatus === "ready") sendMessage(q)
                      else setInput(q)
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/70 bg-white/80 px-3 py-2 text-left text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-[#F3F5FF] dark:bg-[#141A3B]"
                  >
                    <span className="line-clamp-2">{q}</span>
                    <Send className="h-3 w-3 shrink-0 text-primary" />
                  </button>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  )
}
