import { QueryClient } from "@tanstack/react-query"

// Project-wide QueryClient. Defaults tuned for an admin UI:
// - list endpoints stay fresh ~30s (avoid hammering BE while user navigates)
// - retry once on transient errors, no retry on 4xx
// - refetch on window focus only for data the user is actively looking at
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => {
        const status = (error as { response?: { status?: number } })?.response?.status
        if (status && status >= 400 && status < 500) return false
        return failureCount < 1
      },
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: 0,
    },
  },
})
