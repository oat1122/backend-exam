import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core"
import { arrayMove } from "@dnd-kit/sortable"
import { Building2, LayoutGrid, Search, X } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { EmptyState } from "@/components/common/EmptyState"
import { PageHeader } from "@/components/common/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { Classroom } from "@/features/classroom/types"
import { useSchoolList } from "@/features/school/queries"
import type { School } from "@/features/school/types"
import type { Student } from "@/features/student/types"
import { useDebounce } from "@/hooks/useDebounce"
import { useSearchParamsState } from "@/hooks/useSearchParamsState"
import { extractErrorMessage } from "@/lib/api"

import { ClassroomColumn } from "../components/ClassroomColumn"
import { JumpToClassroom, type JumpEntry } from "../components/JumpToClassroom"
import { StudentCard } from "../components/StudentCard"
import {
  useBoardAllSchools,
  useBoardData,
  useStudentMove,
  useStudentMoveAll,
  useStudentReorder,
} from "../queries"

type Mode = "single" | "all"

// Unified section view model — works for both single-mode (1 section, no
// header) and all-mode (N sections, one per school).
type BoardSection = {
  school: School | null
  classrooms: Classroom[]
  studentsByClassroom: Record<string, Student[]>
}

// Move plan handed to the batch executor.
type MovePlan = {
  student: Student
  sourceClassroomId: string
  targetClassroomId: string
}

function BoardSkeleton() {
  return (
    <div className="flex gap-4 overflow-x-hidden pb-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-80 w-72 shrink-0 rounded-lg" />
      ))}
    </div>
  )
}

export function BoardPage() {
  const [params, setParams] = useSearchParamsState({
    school: "",
    q: "",
    mode: "",
  })
  const mode: Mode = params.mode === "all" ? "all" : "single"
  const schoolId = mode === "single" ? params.school || undefined : undefined
  const debouncedQuery = useDebounce(params.q, 200)

  const { data: schoolsData } = useSchoolList()
  const singleData = useBoardData(schoolId)
  const allData = useBoardAllSchools(mode === "all")
  const moveSingle = useStudentMove(schoolId)
  const moveAll = useStudentMoveAll()
  const move = mode === "all" ? moveAll : moveSingle
  const reorder = useStudentReorder(mode, schoolId)

  // Build unified view model from active data source.
  const sections: BoardSection[] | undefined = useMemo(() => {
    if (mode === "all") {
      if (!allData.data) return undefined
      return allData.data.groups.map((g) => ({
        school: g.school,
        classrooms: g.classrooms,
        studentsByClassroom: g.studentsByClassroom,
      }))
    }
    if (!singleData.data) return undefined
    return [
      {
        school: null,
        classrooms: singleData.data.classrooms,
        studentsByClassroom: singleData.data.studentsByClassroom,
      },
    ]
  }, [mode, singleData.data, allData.data])

  const isLoading = mode === "all" ? allData.isLoading : singleData.isLoading
  const isError = mode === "all" ? allData.isError : singleData.isError

  // Client-side filter — apply across all sections; columns stay visible.
  const filteredSections = useMemo(() => {
    if (!sections) return sections
    const q = debouncedQuery.trim().toLowerCase()
    if (!q) return sections
    return sections.map((sec) => {
      const filtered: Record<string, Student[]> = {}
      for (const [cid, list] of Object.entries(sec.studentsByClassroom)) {
        filtered[cid] = list.filter((s) =>
          `${s.firstname} ${s.lastname}`.toLowerCase().includes(q),
        )
      }
      return { ...sec, studentsByClassroom: filtered }
    })
  }, [sections, debouncedQuery])

  // Flat list of visible student ids in render order — index space for Shift+click.
  const visibleStudentIds = useMemo(() => {
    if (!filteredSections) return [] as string[]
    return filteredSections.flatMap((sec) =>
      sec.classrooms.flatMap((c) => (sec.studentsByClassroom[c.id] ?? []).map((s) => s.id)),
    )
  }, [filteredSections])

  // All classrooms across all sections — context menu target list.
  const allClassroomsFlat = useMemo(() => {
    if (!sections) return [] as Classroom[]
    return sections.flatMap((s) => s.classrooms)
  }, [sections])

  // Entries for the Jump-to-classroom palette. Includes the section's school
  // so the user can search by school name/abbrev in all-mode.
  const jumpEntries = useMemo<JumpEntry[]>(() => {
    if (!sections) return []
    return sections.flatMap((sec) =>
      sec.classrooms.map((c) => ({ classroom: c, school: sec.school })),
    )
  }, [sections])

  // Selection model
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [anchorId, setAnchorId] = useState<string | null>(null)

  // Per-card pending tracker for parallel mutations.
  const [pendingIds, setPendingIds] = useState<Set<string>>(new Set())

  // Drag state — snapshot of selection at dragStart.
  const [activeStudent, setActiveStudent] = useState<Student | null>(null)
  const [activeSourceId, setActiveSourceId] = useState<string | null>(null)
  const [activeDragSet, setActiveDragSet] = useState<Set<string>>(new Set())

  // Find a student by id across all sections.
  const findStudent = useCallback(
    (id: string): Student | undefined => {
      if (!sections) return undefined
      for (const sec of sections) {
        for (const list of Object.values(sec.studentsByClassroom)) {
          const s = list.find((x) => x.id === id)
          if (s) return s
        }
      }
      return undefined
    },
    [sections],
  )

  const tracked = useCallback(<T,>(id: string, p: Promise<T>): Promise<T> => {
    setPendingIds((prev) => {
      const next = new Set(prev)
      next.add(id)
      return next
    })
    return p.finally(() => {
      setPendingIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
    })
  }, [])

  // Self-ref for recursive Undo — react-compiler refuses direct self-reference.
  // The 2nd arg lets the recursive call signal `isUndo: true` so the resulting
  // toast doesn't sprout yet-another Undo button (avoids ping-pong).
  const executeBatchMoveRef = useRef<
    (plans: MovePlan[], options?: { isUndo?: boolean }) => void
  >(() => {})

  // Helper: find a classroom (+ its school in all-mode) for toast labeling.
  const classroomLabel = useCallback(
    (classroomId: string): string => {
      if (!sections) return ""
      for (const sec of sections) {
        const c = sec.classrooms.find((x) => x.id === classroomId)
        if (c) {
          const prefix = sec.school ? `${sec.school.abbreviation} · ` : ""
          return `${prefix}Year ${c.year} / Room ${c.room}`
        }
      }
      return ""
    },
    [sections],
  )

  const executeBatchMove = useCallback(
    async (plans: MovePlan[], options?: { isUndo?: boolean }) => {
      const real = plans.filter(
        (p) => p.sourceClassroomId !== p.targetClassroomId,
      )
      if (real.length === 0) return

      const results = await Promise.allSettled(
        real.map((p) =>
          tracked(
            p.student.id,
            move.mutateAsync({
              studentId: p.student.id,
              sourceClassroomId: p.sourceClassroomId,
              targetClassroomId: p.targetClassroomId,
            }),
          ),
        ),
      )

      const succeeded: MovePlan[] = []
      const failedErrors: unknown[] = []
      results.forEach((r, i) => {
        if (r.status === "fulfilled") succeeded.push(real[i])
        else failedErrors.push(r.reason)
      })

      // Toast that resulted FROM an Undo doesn't get its own Undo —
      // otherwise users can ping-pong forever.
      const buildUndo = () =>
        options?.isUndo || succeeded.length === 0
          ? undefined
          : {
              label: "Undo",
              onClick: () =>
                executeBatchMoveRef.current(
                  succeeded.map((p) => ({
                    student: p.student,
                    sourceClassroomId: p.targetClassroomId,
                    targetClassroomId: p.sourceClassroomId,
                  })),
                  { isUndo: true },
                ),
            }

      if (real.length === 1) {
        const only = real[0]
        if (results[0].status === "fulfilled") {
          const verb = options?.isUndo ? "moved back to" : "moved to"
          toast.success(
            `${only.student.firstname} ${only.student.lastname} ${verb} ${classroomLabel(only.targetClassroomId) || "classroom"}`,
            { action: buildUndo() },
          )
        } else {
          toast.error(extractErrorMessage(failedErrors[0]))
        }
        return
      }

      if (failedErrors.length === 0) {
        const verb = options?.isUndo ? "moved back to" : "moved to"
        toast.success(
          `${succeeded.length} students ${verb} ${classroomLabel(real[0].targetClassroomId) || "classroom"}`,
          { action: buildUndo() },
        )
      } else if (succeeded.length === 0) {
        toast.error(
          `Failed to move ${failedErrors.length} student${failedErrors.length === 1 ? "" : "s"}`,
        )
      } else {
        toast.warning(
          `${succeeded.length} moved, ${failedErrors.length} failed`,
          { action: buildUndo() },
        )
      }
    },
    [move, tracked, classroomLabel],
  )

  useEffect(() => {
    executeBatchMoveRef.current = (plans, options) => {
      void executeBatchMove(plans, options)
    }
  }, [executeBatchMove])

  const handleContextMove = useCallback(
    (studentId: string, targetClassroomId: string) => {
      const student = findStudent(studentId)
      if (!student) return
      void executeBatchMove([
        {
          student,
          sourceClassroomId: student.classroom,
          targetClassroomId,
        },
      ])
    },
    [findStudent, executeBatchMove],
  )

  const handleCardClick = useCallback(
    (id: string, mods: { shift: boolean; meta: boolean }) => {
      if (mods.shift && anchorId && visibleStudentIds.length > 0) {
        const anchorIdx = visibleStudentIds.indexOf(anchorId)
        const targetIdx = visibleStudentIds.indexOf(id)
        if (anchorIdx === -1 || targetIdx === -1) {
          setSelected(new Set([id]))
          setAnchorId(id)
          return
        }
        const [lo, hi] =
          anchorIdx < targetIdx ? [anchorIdx, targetIdx] : [targetIdx, anchorIdx]
        setSelected(new Set(visibleStudentIds.slice(lo, hi + 1)))
        return
      }
      if (mods.meta) {
        setSelected((prev) => {
          const next = new Set(prev)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
        setAnchorId(id)
        return
      }
      setSelected(new Set([id]))
      setAnchorId(id)
    },
    [anchorId, visibleStudentIds],
  )

  // Esc clears selection.
  useEffect(() => {
    if (selected.size === 0) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelected(new Set())
        setAnchorId(null)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [selected.size])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor),
  )

  const handleDragStart = (event: DragStartEvent) => {
    const id = event.active.id as string
    const student = findStudent(id)
    setActiveStudent(student ?? null)
    setActiveSourceId(
      (event.active.data.current?.classroomId as string | undefined) ?? null,
    )

    if (selected.has(id)) {
      setActiveDragSet(new Set(selected))
    } else {
      const solo = new Set([id])
      setActiveDragSet(solo)
      setSelected(solo)
      setAnchorId(id)
    }
  }

  // Look up the current ordered student-id list for a classroom (across sections).
  const getClassroomStudentIds = useCallback(
    (classroomId: string): string[] => {
      if (!sections) return []
      for (const sec of sections) {
        const list = sec.studentsByClassroom[classroomId]
        if (list) return list.map((s) => s.id)
      }
      return []
    },
    [sections],
  )

  // Cross-column drop on a specific target card → move + reorder target so the
  // dropped student lands at the user-clicked insertion point.
  const executeMoveWithInsert = useCallback(
    async (
      student: Student,
      sourceClassroomId: string,
      targetClassroomId: string,
      insertIdx: number,
    ) => {
      try {
        await tracked(
          student.id,
          move.mutateAsync({
            studentId: student.id,
            sourceClassroomId,
            targetClassroomId,
          }),
        )
        const targetIds = getClassroomStudentIds(targetClassroomId).filter(
          (id) => id !== student.id,
        )
        const newOrder = [
          ...targetIds.slice(0, insertIdx),
          student.id,
          ...targetIds.slice(insertIdx),
        ]
        await reorder.mutateAsync({
          classroomId: targetClassroomId,
          studentIds: newOrder,
        })
        const target = sections
          ?.flatMap((sec) =>
            sec.classrooms.map((c) => ({ classroom: c, school: sec.school })),
          )
          .find(({ classroom }) => classroom.id === targetClassroomId)
        const label = target
          ? `${target.school ? target.school.abbreviation + " · " : ""}Year ${target.classroom.year} / Room ${target.classroom.room}`
          : "classroom"
        toast.success(`${student.firstname} ${student.lastname} moved to ${label}`, {
          action: {
            label: "Undo",
            onClick: () =>
              executeBatchMoveRef.current(
                [
                  {
                    student,
                    sourceClassroomId: targetClassroomId,
                    targetClassroomId: sourceClassroomId,
                  },
                ],
                { isUndo: true },
              ),
          },
        })
      } catch (err) {
        toast.error(extractErrorMessage(err))
      }
    },
    [move, reorder, tracked, getClassroomStudentIds, sections],
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { over } = event
    const sourceClassroomId = activeSourceId
    const dragSet = activeDragSet
    setActiveStudent(null)
    setActiveSourceId(null)
    setActiveDragSet(new Set())

    if (!over || !sourceClassroomId || dragSet.size === 0) return
    const overId = over.id as string
    const targetClassroomId =
      (over.data.current?.classroomId as string | undefined) ?? overId
    const overIsCard = overId !== targetClassroomId
    const draggedIds = Array.from(dragSet)

    // === SAME-COLUMN reorder (single student, dropped over another card) ===
    if (draggedIds.length === 1 && sourceClassroomId === targetClassroomId && overIsCard) {
      const draggedId = draggedIds[0]
      const list = getClassroomStudentIds(targetClassroomId)
      const oldIdx = list.indexOf(draggedId)
      const newIdx = list.indexOf(overId)
      if (oldIdx === -1 || newIdx === -1 || oldIdx === newIdx) return
      const newOrder = arrayMove(list, oldIdx, newIdx)
      reorder.mutate(
        { classroomId: targetClassroomId, studentIds: newOrder },
        { onError: (err) => toast.error(extractErrorMessage(err)) },
      )
      setSelected(new Set())
      setAnchorId(null)
      return
    }

    // === SINGLE CROSS-COLUMN drop on a card → move + reorder target ===
    if (draggedIds.length === 1 && sourceClassroomId !== targetClassroomId && overIsCard) {
      const draggedId = draggedIds[0]
      const student = findStudent(draggedId)
      if (!student) return
      const targetIds = getClassroomStudentIds(targetClassroomId)
      const insertIdx = targetIds.indexOf(overId)
      if (insertIdx === -1) {
        // Target card disappeared between dragstart and dragend — fall back to plain move.
        void executeBatchMove([
          { student, sourceClassroomId, targetClassroomId },
        ])
      } else {
        void executeMoveWithInsert(student, sourceClassroomId, targetClassroomId, insertIdx)
      }
      setSelected(new Set())
      setAnchorId(null)
      return
    }

    // === DEFAULT: multi-select OR drop on column body → batch PATCH ===
    const plans: MovePlan[] = []
    for (const id of draggedIds) {
      const student = findStudent(id)
      if (!student) continue
      plans.push({
        student,
        sourceClassroomId: student.classroom,
        targetClassroomId,
      })
    }
    if (plans.length === 0) return
    void executeBatchMove(plans)

    setSelected(new Set())
    setAnchorId(null)
  }

  const handleDragCancel = () => {
    setActiveStudent(null)
    setActiveSourceId(null)
    setActiveDragSet(new Set())
  }

  const clearSelectionAndAnchor = () => {
    setSelected(new Set())
    setAnchorId(null)
  }

  const schools = schoolsData?.items ?? []
  const selectedSchool = schools.find((s) => s.id === schoolId)
  const dragCount = activeDragSet.size

  const description =
    mode === "all"
      ? "All schools — drag students between classrooms across any school. Shift+click for range, Cmd/Ctrl+click to toggle."
      : selectedSchool
        ? `${selectedSchool.abbreviation} — drag students between classrooms to reassign. Shift+click for range, Cmd/Ctrl+click to toggle.`
        : "Drag students between classrooms to reassign."

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Classroom Board"
        description={description}
        actions={
          <>
            <Tabs
              value={mode}
              onValueChange={(v) => {
                setParams({ mode: v === "all" ? "all" : "" })
                clearSelectionAndAnchor()
              }}
            >
              <TabsList>
                <TabsTrigger value="single">Single</TabsTrigger>
                <TabsTrigger value="all">All schools</TabsTrigger>
              </TabsList>
            </Tabs>
            {selected.size > 1 && (
              <Badge
                variant="secondary"
                className="flex h-9 items-center gap-1.5 px-3 tabular-nums"
              >
                {selected.size} selected
                <button
                  type="button"
                  onClick={clearSelectionAndAnchor}
                  aria-label="Clear selection"
                  className="hover:text-foreground -mr-1 ml-1"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </Badge>
            )}
            {jumpEntries.length > 0 && <JumpToClassroom entries={jumpEntries} />}
            {(mode === "all" || schoolId) && (
              <div className="relative">
                <Search className="text-muted-foreground absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2" />
                <Input
                  placeholder="Search student…"
                  value={params.q}
                  onChange={(e) => setParams({ q: e.target.value })}
                  className="w-56 pl-8"
                  aria-label="Search students in board"
                />
                {params.q && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setParams({ q: "" })}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-1 h-6 w-6 -translate-y-1/2"
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            )}
            {mode === "single" && (
              <Select
                value={schoolId ?? ""}
                onValueChange={(v) => {
                  setParams({ school: v, q: "" })
                  clearSelectionAndAnchor()
                }}
              >
                <SelectTrigger className="w-64" aria-label="Select school">
                  <SelectValue placeholder="Select a school" />
                </SelectTrigger>
                <SelectContent>
                  {schools.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      <span className="font-medium">{s.abbreviation}</span>
                      <span className="text-muted-foreground ml-2">{s.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </>
        }
      />

      {mode === "single" && !schoolId ? (
        <EmptyState
          icon={LayoutGrid}
          title="Pick a school to get started"
          description="Choose a school from the dropdown above to view its classrooms and students."
        />
      ) : isLoading ? (
        <BoardSkeleton />
      ) : isError || !sections ? (
        <EmptyState
          icon={Building2}
          title="Couldn’t load the board"
          description="Try again or refresh the page."
        />
      ) : sections.flatMap((s) => s.classrooms).length === 0 ? (
        <EmptyState
          icon={Building2}
          title={
            mode === "all" ? "No classrooms yet" : "No classrooms in this school"
          }
          description="Create classrooms first, then come back to assign students."
        />
      ) : (
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
          autoScroll={{ threshold: { x: 0.15, y: 0.15 } }}
        >
          <div className="space-y-6">
            {(filteredSections ?? sections).map((section) => (
              <section
                key={section.school?.id ?? "single"}
                className="space-y-2"
              >
                {section.school && (
                  <header className="flex flex-wrap items-center gap-2 border-b py-2">
                    <Badge variant="secondary">{section.school.abbreviation}</Badge>
                    <Link
                      to={`/school/${section.school.id}`}
                      className="hover:text-foreground hover:underline text-sm font-medium"
                    >
                      {section.school.name}
                    </Link>
                    <span className="text-muted-foreground text-xs">
                      {section.classrooms.length} classroom
                      {section.classrooms.length === 1 ? "" : "s"}
                    </span>
                  </header>
                )}
                <div className="flex gap-4 overflow-x-auto pb-4">
                  {section.classrooms.map((c) => (
                    <ClassroomColumn
                      key={c.id}
                      classroom={c}
                      students={section.studentsByClassroom[c.id] ?? []}
                      allClassrooms={allClassroomsFlat}
                      pendingStudentIds={pendingIds}
                      selectedStudentIds={selected}
                      onContextMove={handleContextMove}
                      onCardClick={handleCardClick}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
          <DragOverlay>
            {activeStudent && activeSourceId && (
              <div className="relative">
                {dragCount > 1 && (
                  <div className="bg-card border-border absolute inset-0 -z-10 translate-x-1.5 translate-y-1.5 rounded-md border shadow-lg" />
                )}
                {dragCount > 2 && (
                  <div className="bg-card border-border absolute inset-0 -z-20 translate-x-3 translate-y-3 rounded-md border shadow-md" />
                )}
                <StudentCard
                  student={activeStudent}
                  classroomId={activeSourceId}
                  ghost
                />
                {dragCount > 1 && (
                  <Badge className="bg-primary text-primary-foreground absolute -top-2 -right-2 tabular-nums shadow">
                    +{dragCount - 1}
                  </Badge>
                )}
              </div>
            )}
          </DragOverlay>
        </DndContext>
      )}

      {selected.size > 0 && (
        <div
          aria-hidden
          className="fixed inset-0 -z-10"
          onClick={clearSelectionAndAnchor}
        />
      )}
    </div>
  )
}
