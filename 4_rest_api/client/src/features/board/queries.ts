import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { classroomKeys } from "@/features/classroom/queries"
import type { Classroom } from "@/features/classroom/types"
import { schoolKeys } from "@/features/school/queries"
import type { School } from "@/features/school/types"
import { studentKeys } from "@/features/student/queries"
import type { Student } from "@/features/student/types"
import { api } from "@/lib/api"

export const boardKeys = {
  all: ["board"] as const,
  detail: (schoolId: string) => ["board", schoolId] as const,
  allSchools: ["board", "all"] as const,
}

// BE caps pagination at PAGE_SIZE=20. Loop pages so the board sees every
// student/classroom in the selected school in one shot. Exam scope (~hundreds)
// keeps round-trips small.
async function fetchAll<T>(
  path: string,
  params: Record<string, string>,
): Promise<T[]> {
  const all: T[] = []
  let page = 1
  while (true) {
    const res = await api.list<T>(path, { ...params, page })
    all.push(...res.items)
    if (!res.next) break
    page++
  }
  return all
}

export type BoardData = {
  classrooms: Classroom[]
  // Map of classroom.id → students, sorted by created_at ascending.
  // Plain object (not Map) for clone-friendliness in optimistic updates.
  studentsByClassroom: Record<string, Student[]>
}

export function useBoardData(schoolId: string | undefined) {
  return useQuery({
    queryKey: schoolId ? boardKeys.detail(schoolId) : boardKeys.all,
    enabled: !!schoolId,
    queryFn: async (): Promise<BoardData> => {
      const [classrooms, students] = await Promise.all([
        fetchAll<Classroom>("/classroom/", { school: schoolId! }),
        fetchAll<Student>("/student/", { school: schoolId! }),
      ])

      const studentsByClassroom: Record<string, Student[]> = {}
      // Pre-seed empty arrays so every classroom column renders (even empty).
      for (const c of classrooms) studentsByClassroom[c.id] = []
      for (const s of students) {
        const bucket = studentsByClassroom[s.classroom]
        if (bucket) bucket.push(s)
        // Students whose classroom is missing from `classrooms` (shouldn't
        // happen since both fetched with same school filter) are dropped.
      }
      for (const list of Object.values(studentsByClassroom)) {
        list.sort((a, b) => a.created_at.localeCompare(b.created_at))
      }

      return { classrooms, studentsByClassroom }
    },
  })
}

type MoveVars = {
  studentId: string
  sourceClassroomId: string
  targetClassroomId: string
}

// Optimistic move — student snaps to target column immediately, rolls back on
// failure. PATCH only sends `classroom` (BE doesn't need source).
export function useStudentMove(schoolId: string | undefined) {
  const qc = useQueryClient()
  const key = schoolId ? boardKeys.detail(schoolId) : boardKeys.all

  return useMutation({
    mutationFn: ({ studentId, targetClassroomId }: MoveVars) =>
      api.patch<Student>(`/student/${studentId}/`, { classroom: targetClassroomId }),

    onMutate: async ({ studentId, sourceClassroomId, targetClassroomId }) => {
      // Prevent in-flight refetches from overwriting our optimistic state.
      await qc.cancelQueries({ queryKey: key })

      const prev = qc.getQueryData<BoardData>(key)
      if (!prev) return { prev }

      const sourceList = prev.studentsByClassroom[sourceClassroomId] ?? []
      const moved = sourceList.find((s) => s.id === studentId)
      if (!moved) return { prev }

      const next: Record<string, Student[]> = { ...prev.studentsByClassroom }
      next[sourceClassroomId] = sourceList.filter((s) => s.id !== studentId)

      // Insert into target list at sorted position (created_at ASC) so the
      // moved card lands in its "real" slot — no flash when BE refetch lands.
      const movedUpdated = { ...moved, classroom: targetClassroomId }
      const targetList = next[targetClassroomId] ?? []
      const insertIdx = targetList.findIndex(
        (s) => s.created_at > movedUpdated.created_at,
      )
      next[targetClassroomId] =
        insertIdx === -1
          ? [...targetList, movedUpdated]
          : [
              ...targetList.slice(0, insertIdx),
              movedUpdated,
              ...targetList.slice(insertIdx),
            ]

      qc.setQueryData<BoardData>(key, { ...prev, studentsByClassroom: next })

      return { prev }
    },

    onError: (_err, _vars, ctx) => {
      // Rollback the optimistic mutation.
      if (ctx?.prev) qc.setQueryData(key, ctx.prev)
    },

    onSettled: () => {
      // Re-fetch authoritative state regardless of success/failure.
      // Also invalidate the regular student/classroom caches — any list/detail
      // page currently mounted will refresh accordingly.
      qc.invalidateQueries({ queryKey: key })
      qc.invalidateQueries({ queryKey: studentKeys.all })
      qc.invalidateQueries({ queryKey: classroomKeys.all })
    },
  })
}

// ===== All-schools mode =====

export type BoardGroup = {
  school: School
  classrooms: Classroom[]
  studentsByClassroom: Record<string, Student[]>
}

export type BoardAllData = {
  groups: BoardGroup[]
}

// Fetches every school, classroom, and student in one shot. Groups by school
// for stacked render. Used for cross-school drag mode.
export function useBoardAllSchools(enabled: boolean) {
  return useQuery({
    queryKey: boardKeys.allSchools,
    enabled,
    queryFn: async (): Promise<BoardAllData> => {
      const [schools, classrooms, students] = await Promise.all([
        fetchAll<School>("/school/", {}),
        fetchAll<Classroom>("/classroom/", {}),
        fetchAll<Student>("/student/", {}),
      ])

      // Group classrooms by school id.
      const classroomsBySchool = new Map<string, Classroom[]>()
      for (const c of classrooms) {
        const arr = classroomsBySchool.get(c.school) ?? []
        arr.push(c)
        classroomsBySchool.set(c.school, arr)
      }

      // Group students by classroom id (across all schools).
      const studentsByClassroom: Record<string, Student[]> = {}
      for (const c of classrooms) studentsByClassroom[c.id] = []
      for (const s of students) {
        const bucket = studentsByClassroom[s.classroom]
        if (bucket) bucket.push(s)
      }
      for (const list of Object.values(studentsByClassroom)) {
        list.sort((a, b) => a.created_at.localeCompare(b.created_at))
      }

      const groups: BoardGroup[] = []
      for (const school of schools) {
        const schoolClassrooms = (classroomsBySchool.get(school.id) ?? []).slice()
        schoolClassrooms.sort((a, b) => a.year - b.year || a.room - b.room)
        // Pull students sub-map for this school's classrooms only.
        const byClassroom: Record<string, Student[]> = {}
        for (const c of schoolClassrooms) {
          byClassroom[c.id] = studentsByClassroom[c.id] ?? []
        }
        groups.push({ school, classrooms: schoolClassrooms, studentsByClassroom: byClassroom })
      }
      return { groups }
    },
  })
}

// Optimistic move in all-schools mode. Mirrors useStudentMove logic but
// operates on the BoardAllData shape — must find & update the correct group.
export function useStudentMoveAll() {
  const qc = useQueryClient()
  const key = boardKeys.allSchools

  return useMutation({
    mutationFn: ({ studentId, targetClassroomId }: MoveVars) =>
      api.patch<Student>(`/student/${studentId}/`, { classroom: targetClassroomId }),

    onMutate: async ({ studentId, sourceClassroomId, targetClassroomId }) => {
      await qc.cancelQueries({ queryKey: key })

      const prev = qc.getQueryData<BoardAllData>(key)
      if (!prev) return { prev }

      // Find source group + moved student (search across groups since
      // classroom→school is implicit through the data structure).
      let sourceGroupIdx = -1
      let movedStudent: Student | undefined
      for (let i = 0; i < prev.groups.length; i++) {
        const sourceList = prev.groups[i].studentsByClassroom[sourceClassroomId]
        if (!sourceList) continue
        const found = sourceList.find((s) => s.id === studentId)
        if (found) {
          sourceGroupIdx = i
          movedStudent = found
          break
        }
      }
      if (sourceGroupIdx === -1 || !movedStudent) return { prev }

      // Find target group (the school that contains targetClassroomId).
      let targetGroupIdx = -1
      for (let i = 0; i < prev.groups.length; i++) {
        if (targetClassroomId in prev.groups[i].studentsByClassroom) {
          targetGroupIdx = i
          break
        }
      }
      if (targetGroupIdx === -1) return { prev }

      const movedUpdated = { ...movedStudent, classroom: targetClassroomId }
      const nextGroups = prev.groups.map((g, i) => {
        if (i !== sourceGroupIdx && i !== targetGroupIdx) return g
        const byClassroom = { ...g.studentsByClassroom }
        if (i === sourceGroupIdx) {
          byClassroom[sourceClassroomId] = (
            byClassroom[sourceClassroomId] ?? []
          ).filter((s) => s.id !== studentId)
        }
        if (i === targetGroupIdx) {
          const targetList = byClassroom[targetClassroomId] ?? []
          const insertIdx = targetList.findIndex(
            (s) => s.created_at > movedUpdated.created_at,
          )
          byClassroom[targetClassroomId] =
            insertIdx === -1
              ? [...targetList, movedUpdated]
              : [
                  ...targetList.slice(0, insertIdx),
                  movedUpdated,
                  ...targetList.slice(insertIdx),
                ]
        }
        return { ...g, studentsByClassroom: byClassroom }
      })

      qc.setQueryData<BoardAllData>(key, { groups: nextGroups })
      return { prev }
    },

    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev)
    },

    onSettled: () => {
      qc.invalidateQueries({ queryKey: boardKeys.all })
      qc.invalidateQueries({ queryKey: studentKeys.all })
      qc.invalidateQueries({ queryKey: classroomKeys.all })
      qc.invalidateQueries({ queryKey: schoolKeys.all })
    },
  })
}

// ===== Reorder students within a classroom =====

type ReorderVars = {
  classroomId: string
  studentIds: string[]
}

// Optimistic in-column reorder. Patches whichever board cache is active
// (single or all-schools) by replacing the student list of the target
// classroom with the new order.
export function useStudentReorder(mode: "single" | "all", schoolId?: string) {
  const qc = useQueryClient()
  const singleKey = schoolId ? boardKeys.detail(schoolId) : boardKeys.all
  const allKey = boardKeys.allSchools
  const key = mode === "all" ? allKey : singleKey

  return useMutation({
    mutationFn: ({ classroomId, studentIds }: ReorderVars) =>
      api.post(`/classroom/${classroomId}/reorder/`, { student_ids: studentIds }),

    onMutate: async ({ classroomId, studentIds }) => {
      await qc.cancelQueries({ queryKey: key })

      if (mode === "all") {
        const prev = qc.getQueryData<BoardAllData>(key)
        if (!prev) return { prev: undefined }
        const nextGroups = prev.groups.map((g) => {
          const list = g.studentsByClassroom[classroomId]
          if (!list) return g
          const byId = new Map(list.map((s) => [s.id, s]))
          const reordered = studentIds
            .map((id) => byId.get(id))
            .filter((s): s is Student => !!s)
          return {
            ...g,
            studentsByClassroom: {
              ...g.studentsByClassroom,
              [classroomId]: reordered,
            },
          }
        })
        qc.setQueryData<BoardAllData>(key, { groups: nextGroups })
        return { prev }
      }

      const prev = qc.getQueryData<BoardData>(key)
      if (!prev) return { prev: undefined }
      const list = prev.studentsByClassroom[classroomId] ?? []
      const byId = new Map(list.map((s) => [s.id, s]))
      const reordered = studentIds
        .map((id) => byId.get(id))
        .filter((s): s is Student => !!s)
      qc.setQueryData<BoardData>(key, {
        ...prev,
        studentsByClassroom: {
          ...prev.studentsByClassroom,
          [classroomId]: reordered,
        },
      })
      return { prev }
    },

    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev)
    },

    onSettled: () => {
      qc.invalidateQueries({ queryKey: boardKeys.all })
      qc.invalidateQueries({ queryKey: studentKeys.all })
      qc.invalidateQueries({ queryKey: classroomKeys.all })
    },
  })
}
