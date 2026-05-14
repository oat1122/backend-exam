import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { api } from "@/lib/api"

import type { ClassroomFormValues } from "./schemas"
import type { Classroom, ClassroomDetail } from "./types"

export type ClassroomFilters = { school?: string }

export const classroomKeys = {
  all: ["classrooms"] as const,
  list: (filters?: ClassroomFilters) => ["classrooms", "list", filters ?? {}] as const,
  detail: (id: string) => ["classrooms", "detail", id] as const,
}

export function useClassroomList(filters?: ClassroomFilters) {
  return useQuery({
    queryKey: classroomKeys.list(filters),
    queryFn: () => api.list<Classroom>("/classroom/", filters),
    placeholderData: keepPreviousData,
  })
}

export function useClassroomDetail(id: string | undefined) {
  return useQuery({
    queryKey: classroomKeys.detail(id ?? ""),
    queryFn: () => api.get<ClassroomDetail>(`/classroom/${id}/`),
    enabled: !!id,
  })
}

export function useClassroomCreate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: ClassroomFormValues) => api.post<Classroom>("/classroom/", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: classroomKeys.all }),
  })
}

type ClassroomUpdateVars = { id: string } & Partial<ClassroomFormValues>

export function useClassroomUpdate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: ClassroomUpdateVars) =>
      api.patch<Classroom>(`/classroom/${id}/`, body),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: classroomKeys.all })
      qc.invalidateQueries({ queryKey: classroomKeys.detail(id) })
    },
  })
}

export function useClassroomDelete() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/classroom/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: classroomKeys.all }),
  })
}
