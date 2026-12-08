import { requestJson, sendJson } from "@/lib/api"

export type SignalSample = { time: number } & Record<string, number>

export type EcgVitals = {
  heartRate: number | null
  rrStdMs: number | null
  rrMeanMs: number | null
  beatCount: number
}

export type EegMetrics = {
  alphaBetaRatio: number
  thetaRelative: number
  deltaRelative: number
  waveVariability: number
  bandRelative: Record<"delta" | "theta" | "alpha" | "beta" | "gamma", number>
}

export type EcgWindow = {
  fs: number
  duration: number
  leads: string[]
  samples: SignalSample[]
  vitals: EcgVitals
}

export type EegWindow = {
  fs: number
  duration: number
  channels: string[]
  samples: SignalSample[]
  metrics: EegMetrics
}

export type EcgParams = {
  duration?: number
  fs?: number
  hr?: number
  hrv?: number
  seed?: number
}

export type EegParams = {
  duration?: number
  fs?: number
  seed?: number
}

export type ChatTurn = { role: "user" | "assistant"; content: string }

function toQuery(params?: Record<string, number | undefined>) {
  if (!params) return ""
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && !Number.isNaN(value)) search.set(key, String(value))
  }
  const str = search.toString()
  return str ? `?${str}` : ""
}

export const fetchEcg = (signal?: AbortSignal, params?: EcgParams) =>
  requestJson<EcgWindow>(`/api/ecg${toQuery(params)}`, { signal })

export const fetchEeg = (signal?: AbortSignal, params?: EegParams) =>
  requestJson<EegWindow>(`/api/eeg${toQuery(params)}`, { signal })

export const fetchHealth = () => requestJson<{ status: string; chat: boolean }>("/api/health")

export const sendChat = async (messages: ChatTurn[], addedFeatures: string[]) =>
  (await sendJson<{ reply: string }>("/api/chat", "POST", { messages, addedFeatures })).reply
