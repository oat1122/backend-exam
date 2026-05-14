import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { GripVertical, Loader2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import type { Student } from "@/features/student/types"
import { cn } from "@/lib/utils"

type Props = {
  student: Student
  // Source classroom id — included in drag data so onDragEnd can detect
  // same-column drops without scanning the cache.
  classroomId: string
  // When rendered inside <DragOverlay>, transforms/drag listeners are not
  // applied — it's just a visual ghost following the cursor.
  ghost?: boolean
  // Optimistic mutation is in-flight for this student. Show subtle pulse so
  // user understands the move hasn't committed yet.
  isPending?: boolean
  // Part of an active multi-select. Renders a ring so user sees the group.
  isSelected?: boolean
  // Click handler from BoardPage — drives selection state.
  // Receives shift/meta/ctrl key flags for OS-standard selection rules.
  onCardClick?: (id: string, mods: { shift: boolean; meta: boolean }) => void
}

export function StudentCard({
  student,
  classroomId,
  ghost = false,
  isPending = false,
  isSelected = false,
  onCardClick,
}: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: student.id,
      data: { classroomId },
      disabled: ghost,
    })

  const style = ghost
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        // `transition` is a string like "transform 250ms ease" from dnd-kit —
        // applies smoothly when neighbors animate into a new position.
        transition,
      }

  return (
    <div
      ref={ghost ? undefined : setNodeRef}
      style={style}
      {...(ghost ? {} : attributes)}
      {...(ghost ? {} : listeners)}
      onClick={
        ghost || !onCardClick
          ? undefined
          : (e) =>
              onCardClick(student.id, {
                shift: e.shiftKey,
                meta: e.metaKey || e.ctrlKey,
              })
      }
      className={cn(
        "group bg-card border-border flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm",
        "select-none",
        ghost
          ? "ring-primary/30 cursor-grabbing rotate-2 scale-[1.02] shadow-2xl ring-2"
          : "cursor-grab transition-colors active:cursor-grabbing hover:bg-muted/50",
        isDragging && !ghost && "opacity-40",
        isSelected && !ghost && "ring-primary bg-primary/5 ring-2",
        // Pending ring layered after selected so it visually wins during mutation.
        isPending && !ghost && "ring-primary/40 ring-2 ring-offset-1",
      )}
    >
      <GripVertical
        className={cn(
          "text-muted-foreground h-3.5 w-3.5 shrink-0 transition-opacity",
          // Hover-only handle: invisible until cursor enters card.
          // Always visible during ghost (drag overlay) for orientation.
          ghost ? "opacity-100" : "opacity-0 group-hover:opacity-100",
        )}
        aria-hidden
      />
      <span className="flex-1 truncate font-medium">
        {student.firstname} {student.lastname}
      </span>
      {isPending && !ghost && (
        <Loader2 className="text-primary h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden />
      )}
      <Badge variant="outline" className="font-mono text-[10px]">
        {student.gender}
      </Badge>
    </div>
  )
}
