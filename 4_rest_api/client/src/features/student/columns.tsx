import type { ColumnDef } from "@tanstack/react-table"
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Classroom } from "@/features/classroom/types"
import type { School } from "@/features/school/types"

import type { Student } from "./types"

type ColumnOpts = {
  classroomMap: Map<string, Classroom>
  schoolMap: Map<string, School>
  onEdit: (student: Student) => void
  onDelete: (student: Student) => void
}

export function makeStudentColumns({
  classroomMap,
  schoolMap,
  onEdit,
  onDelete,
}: ColumnOpts): ColumnDef<Student>[] {
  return [
    {
      id: "name",
      header: "Name",
      cell: ({ row }) => (
        <span className="font-medium">
          {row.original.firstname} {row.original.lastname}
        </span>
      ),
    },
    {
      accessorKey: "gender",
      header: "Gender",
      cell: ({ row }) => (
        <Badge variant="outline" className="font-mono">
          {row.original.gender}
        </Badge>
      ),
    },
    {
      accessorKey: "classroom",
      header: "Classroom",
      cell: ({ row }) => {
        const classroom = classroomMap.get(row.original.classroom)
        if (!classroom) return <span className="text-muted-foreground">—</span>
        const school = schoolMap.get(classroom.school)
        return (
          <div className="flex items-center gap-2 text-sm">
            {school && (
              <Badge variant="secondary" className="font-medium">
                {school.abbreviation}
              </Badge>
            )}
            <span className="text-muted-foreground">
              Y{classroom.year}/R{classroom.room}
            </span>
          </div>
        )
      },
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <div onClick={(e) => e.stopPropagation()} className="text-right">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open menu">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(row.original)}>
                <Pencil className="mr-2 h-4 w-4" /> Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDelete(row.original)}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ]
}
