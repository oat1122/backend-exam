import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { api } from "@/lib/api"

import type { TeacherFormValues } from "./schemas"
import type { Gender, Teacher, TeacherDetail } from "./types"

export type TeacherFilters = {
  school?: string
  classroom?: string
  firstname?: string
  lastname?: string
  gender?: Gender
}

export const teacherKeys = {
  all: ["teachers"] as const,
  list: (filters?: TeacherFilters) => ["teachers", "list", filters ?? {}] as const,
  detail: (id: string) => ["teachers", "detail", id] as const,
}

export function useTeacherList(filters?: TeacherFilters) {
  return useQuery({
    queryKey: teacherKeys.list(filters),
    queryFn: () => api.list<Teacher>("/teacher/", filters),
    placeholderData: keepPreviousData,
  })
}

export function useTeacherDetail(id: string | undefined) {
  return useQuery({
    queryKey: teacherKeys.detail(id ?? ""),
    queryFn: () => api.get<TeacherDetail>(`/teacher/${id}/`),
    enabled: !!id,
  })
}

export function useTeacherCreate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: TeacherFormValues) => api.post<Teacher>("/teacher/", body),
    onSuccess: () => qc.invalidateQueries({ queryKey: teacherKeys.all }),
  })
}

type TeacherUpdateVars = { id: string } & Partial<TeacherFormValues>

export function useTeacherUpdate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: TeacherUpdateVars) =>
      api.patch<Teacher>(`/teacher/${id}/`, body),
    onSuccess: (_data, { id }) => {
      qc.invalidateQueries({ queryKey: teacherKeys.all })
      qc.invalidateQueries({ queryKey: teacherKeys.detail(id) })
    },
  })
}

export function useTeacherDelete() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`/teacher/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: teacherKeys.all }),
  })
}
