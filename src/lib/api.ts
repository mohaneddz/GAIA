const DEFAULT_API_URL = import.meta.env.VITE_SIGNAL_API_URL ?? "http://127.0.0.1:5600"

export function getApiUrl(): string {
  try {
    const custom = localStorage.getItem("eir_api_url")?.trim()
    if (custom) return custom.replace(/\/+$/, "")
  } catch {
    // ignore storage access errors
  }
  return DEFAULT_API_URL
}

export function setCustomApiUrl(url: string) {
  try {
    const trimmed = url.trim().replace(/\/+$/, "")
    if (!trimmed || trimmed === DEFAULT_API_URL) {
      localStorage.removeItem("eir_api_url")
    } else {
      localStorage.setItem("eir_api_url", trimmed)
    }
  } catch {
    // ignore
  }
}

export const apiUrl = DEFAULT_API_URL

export const serverDownMessage =
  "The EIR local inference server is not reachable. Start it with `python server/app.py`."

// fetch() rejects with a TypeError only when the request never reached a server.
export const errorMessage = (err: unknown) =>
  err instanceof TypeError ? serverDownMessage : err instanceof Error ? err.message : String(err)

export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${getApiUrl()}${path}`, init)
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.error ?? `Server returned ${response.status}`)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export const sendJson = <T>(path: string, method: string, body: unknown, signal?: AbortSignal) =>
  requestJson<T>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  })
