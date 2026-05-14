import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { api } from "@/lib/api"

import type { StudentFormValues } from "./schemas"
import type { Gender, Student, StudentDetail } from "./types"

export type StudentFilters = {
  school?: string
  classroom?: string
  firstname?: string
  lastname?: string
  gender?: Gender
}

export const studentKeys = {
  all: ["students"] as const,
  list: (filters?: StudentFilters) => ["students", "list", filters ?? {}] as const,
  detail: (id: string) => ["students", "detail", id] as const,
}

export function useStudentList(filters?: StudentFilters) {
  return useQuery({
    queryKey: studentKeys.list(filters),
    queryFn: () => api.list<Student>("/student/", filters),
    placeholderData: keepPreviousData,
  })
}

export function useStudentDetail(id: string | undefined) {
  return useQuery({
    queryKey: studentKeys.detail(id ?? ""),
    queryFn: () => api.get<StudentDetail>(`/student/${id}/`),
    enabled: !!id,
  })
}

export function useStudentCreate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: StudentFormValues) => api.post<Student>("/student/", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: studentKeys.all }),
  })
}

type StudentUpdateVars = { id: string } & Partial<StudentFormValues>

export function useStudentUpdate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: StudentUpdateVars) =>
      api.patch<Student>(`/student/${id}/`, body),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: studentKeys.all })
      qc.invalidateQueries({ queryKey: studentKeys.detail(id) })
    },
  })
}

export function useStudentDelete() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/student/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: studentKeys.all }),
  })
}
