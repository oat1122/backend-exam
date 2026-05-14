import type { ReactNode } from "react"

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import type { Classroom } from "@/features/classroom/types"
import type { Student } from "@/features/student/types"

type Props = {
  student: Student
  // Classrooms available for moving. Caller typically excludes the student's
  // current classroom.
  otherClassrooms: Classroom[]
  onMoveTo: (targetClassroomId: string) => void
  children: ReactNode
}

// Right-click wrapper around a StudentCard. Provides a "Move to ▸" submenu
// listing all other classrooms in scope. Acts as a discoverable alternative
// to drag-and-drop for keyboard or touchpad users.
export function StudentContextMenu({
  student,
  otherClassrooms,
  onMoveTo,
  children,
}: Props) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuLabel className="text-muted-foreground text-xs">
          {student.firstname} {student.lastname}
        </ContextMenuLabel>
        <ContextMenuSeparator />
        <ContextMenuSub>
          <ContextMenuSubTrigger disabled={otherClassrooms.length === 0}>
            Move to…
          </ContextMenuSubTrigger>
          <ContextMenuSubContent className="max-h-72 overflow-y-auto">
            {otherClassrooms.length === 0 ? (
              <ContextMenuItem disabled>No other classrooms</ContextMenuItem>
            ) : (
              otherClassrooms.map((c) => (
                <ContextMenuItem key={c.id} onClick={() => onMoveTo(c.id)}>
                  Year {c.year} / Room {c.room}
                </ContextMenuItem>
              ))
            )}
          </ContextMenuSubContent>
        </ContextMenuSub>
      </ContextMenuContent>
    </ContextMenu>
  )
}
