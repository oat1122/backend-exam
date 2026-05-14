import { useDroppable } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { useMemo } from "react"

import { Badge } from "@/components/ui/badge"
import type { Classroom } from "@/features/classroom/types"
import type { Student } from "@/features/student/types"
import { cn } from "@/lib/utils"

import { StudentCard } from "./StudentCard"
import { StudentContextMenu } from "./StudentContextMenu"

type Props = {
  classroom: Classroom
  students: Student[]
  // All classrooms in board scope — used by the right-click context menu so
  // each student card can offer "Move to ▸ <other classroom>" entries.
  allClassrooms: Classroom[]
  // Ids of students currently being mutated. Set so multi-select drag can
  // mark several cards as pending in parallel.
  pendingStudentIds: ReadonlySet<string>
  // Ids of selected students (multi-select). ReadonlySet so consumers can't
  // mutate the parent's state by reference.
  selectedStudentIds: ReadonlySet<string>
  // Fired when user picks a destination from the right-click submenu.
  onContextMove: (studentId: string, targetClassroomId: string) => void
  // Forwarded to StudentCard for selection clicks (with shift/meta detected).
  onCardClick: (id: string, mods: { shift: boolean; meta: boolean }) => void
}

export function ClassroomColumn({
  classroom,
  students,
  allClassrooms,
  pendingStudentIds,
  selectedStudentIds,
  onContextMove,
  onCardClick,
}: Props) {
  const { setNodeRef, isOver } = useDroppable({
    id: classroom.id,
    // Mirror sortable item data so onDragEnd can uniformly read
    // `over.data.current?.classroomId`.
    data: { classroomId: classroom.id },
  })
  const isEmpty = students.length === 0
  const studentIds = students.map((s) => s.id)
  // Classrooms other than the current one — destinations for "Move to" menu.
  const otherClassrooms = useMemo(
    () => allClassrooms.filter((c) => c.id !== classroom.id),
    [allClassrooms, classroom.id],
  )

  return (
    <div
      // `data-classroom-id` is queried by the Jump-to-classroom palette to
      // scrollIntoView when the user picks a destination.
      data-classroom-id={classroom.id}
      // Fixed-width column with a capped overall height so the page stays
      // bounded even when sections have many tall columns. Body scrolls
      // internally — header stays put at column top.
      className={cn(
        "bg-muted/30 flex max-h-[70vh] w-72 shrink-0 flex-col rounded-lg border transition-shadow",
        isOver ? "ring-primary ring-2" : "border-border",
      )}
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b px-3 py-2">
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold">Year {classroom.year}</span>
          <span className="text-muted-foreground text-xs">Room {classroom.room}</span>
        </div>
        <Badge variant="secondary" className="tabular-nums">
          {students.length}
        </Badge>
      </header>
      <div
        ref={setNodeRef}
        className={cn(
          // Scrollable body. dnd-kit auto-scroll picks this up as the
          // nearest scroll container when dragging near top/bottom.
          "flex-1 space-y-2 overflow-y-auto p-2",
          isOver && "bg-primary/5 transition-colors",
        )}
      >
        {isEmpty ? (
          <div
            className={cn(
              "text-muted-foreground flex h-24 items-center justify-center rounded-md border border-dashed text-xs",
              isOver && "border-primary text-primary",
            )}
          >
            Drop student here
          </div>
        ) : (
          // SortableContext lets neighbor cards animate smoothly during drag.
          // strategy=verticalListSortingStrategy = vertical stacking layout.
          <SortableContext items={studentIds} strategy={verticalListSortingStrategy}>
            {students.map((s) => (
              <StudentContextMenu
                key={s.id}
                student={s}
                otherClassrooms={otherClassrooms}
                onMoveTo={(targetId) => onContextMove(s.id, targetId)}
              >
                <StudentCard
                  student={s}
                  classroomId={classroom.id}
                  isPending={pendingStudentIds.has(s.id)}
                  isSelected={selectedStudentIds.has(s.id)}
                  onCardClick={onCardClick}
                />
              </StudentContextMenu>
            ))}
          </SortableContext>
        )}
      </div>
    </div>
  )
}
