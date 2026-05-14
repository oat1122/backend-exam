import { useCallback, useMemo } from "react"
import { useSearchParams } from "react-router-dom"

type Stringy = string | number | undefined | null

// Reads/writes a typed subset of URL search params.
//   const [filters, setFilters] = useSearchParamsState({ name: "", gender: "" })
//   setFilters({ name: "alpha" })        // shallow merge into URL
//   setFilters({ name: undefined })       // removes the key
//
// Empty strings / undefined / null are dropped from the URL so DRF receives
// the param omitted (per fe-be-integration.md §7).
export function useSearchParamsState<T extends Record<string, Stringy>>(
  defaults: T,
): [T, (next: Partial<T>) => void] {
  const [searchParams, setSearchParams] = useSearchParams()

  const value = useMemo(() => {
    const out = { ...defaults } as Record<string, Stringy>
    for (const key of Object.keys(defaults)) {
      const v = searchParams.get(key)
      if (v !== null) out[key] = v
    }
    return out as T
  }, [searchParams, defaults])

  const setValue = useCallback(
    (next: Partial<T>) => {
      setSearchParams(
        (prev) => {
          const merged = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(next)) {
            if (v === undefined || v === null || v === "") {
              merged.delete(k)
            } else {
              merged.set(k, String(v))
            }
          }
          return merged
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  return [value, setValue]
}
