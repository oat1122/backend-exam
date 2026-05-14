import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { api } from "@/lib/api"

import type { SchoolFormValues } from "./schemas"
import type { School, SchoolDetail } from "./types"

export type SchoolFilters = { name?: string }

export const schoolKeys = {
  all: ["schools"] as const,
  list: (filters?: SchoolFilters) => ["schools", "list", filters ?? {}] as const,
  detail: (id: string) => ["schools", "detail", id] as const,
}

export function useSchoolList(filters?: SchoolFilters) {
  return useQuery({
    queryKey: schoolKeys.list(filters),
    queryFn: () => api.list<School>("/school/", filters),
    placeholderData: keepPreviousData,
  })
}

export function useSchoolDetail(id: string | undefined) {
  return useQuery({
    queryKey: schoolKeys.detail(id ?? ""),
    queryFn: () => api.get<SchoolDetail>(`/school/${id}/`),
    enabled: !!id,
  })
}

export function useSchoolCreate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: SchoolFormValues) => api.post<School>("/school/", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: schoolKeys.all }),
  })
}

type SchoolUpdateVars = { id: string } & Partial<SchoolFormValues>

export function useSchoolUpdate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: SchoolUpdateVars) =>
      api.patch<School>(`/school/${id}/`, body),
    // Invalidate detail rather than setQueryData — the PATCH response is the
    // list serializer (no classroom/teacher/student counts), so writing it
    // straight into the detail cache would wipe those computed fields until
    // the next refetch.
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: schoolKeys.all })
      qc.invalidateQueries({ queryKey: schoolKeys.detail(id) })
    },
  })
}

export function useSchoolDelete() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/school/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: schoolKeys.all }),
  })
}
