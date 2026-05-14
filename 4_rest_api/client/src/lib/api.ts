import axios, { AxiosError, type AxiosRequestConfig } from "axios"

// Base URL of the Django REST API. Read from `VITE_API_URL` in `.env`
// (see `client/.env.example`). Falls back to local dev server.
export const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000/api/v1"

export const http = axios.create({
  baseURL: API_URL,
  headers: { "Content-Type": "application/json", Accept: "application/json" },
})

export type Paginated<T> = {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

// Thin wrapper that exposes only what callers need.
// Always pass plain JS objects; axios serializes/deserializes JSON for you.
export const api = {
  get: async <T,>(path: string, config?: AxiosRequestConfig): Promise<T> =>
    (await http.get<T>(path, config)).data,

  list: async <T,>(
    path: string,
    params?: Record<string, string | number | undefined>,
  ): Promise<{ items: T[]; count: number; next: string | null }> => {
    const res = await http.get<Paginated<T>>(path, { params })
    return { items: res.data.results, count: res.data.count, next: res.data.next }
  },

  post: async <T,>(path: string, body?: unknown): Promise<T> =>
    (await http.post<T>(path, body)).data,

  patch: async <T,>(path: string, body?: unknown): Promise<T> =>
    (await http.patch<T>(path, body)).data,

  put: async <T,>(path: string, body?: unknown): Promise<T> =>
    (await http.put<T>(path, body)).data,

  delete: async (path: string): Promise<void> => {
    await http.delete(path)
  },
}

// DRF errors come in two shapes:
//   400: { fieldName: ["error msg"], ... }  or  { non_field_errors: [...] }
//   401/403/404: { detail: "..." }
type DrfFieldErrors = Record<string, string[]>
type DrfDetailError = { detail: string }

export function extractErrorMessage(err: unknown): string {
  if (err instanceof AxiosError && err.response) {
    const data = err.response.data as unknown
    if (typeof data === "object" && data !== null) {
      if ("detail" in data && typeof (data as DrfDetailError).detail === "string") {
        return (data as DrfDetailError).detail
      }
      const firstField = Object.values(data as DrfFieldErrors)[0]
      if (Array.isArray(firstField) && firstField.length > 0) return firstField[0]
    }
    return err.message
  }
  if (err instanceof Error) return err.message
  return "Unknown error"
}

export { AxiosError }
