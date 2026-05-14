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

import type { School } from "../school/types"

import type { Classroom } from "./types"

type ColumnOpts = {
  schoolMap: Map<string, School>
  onEdit: (classroom: Classroom) => void
  onDelete: (classroom: Classroom) => void
}

export function makeClassroomColumns({
  schoolMap,
  onEdit,
  onDelete,
}: ColumnOpts): ColumnDef<Classroom>[] {
  return [
    {
      accessorKey: "year",
      header: "Year",
      cell: ({ row }) => (
        <span className="font-medium tabular-nums">{row.original.year}</span>
      ),
    },
    {
      accessorKey: "room",
      header: "Room",
      cell: ({ row }) => <span className="tabular-nums">{row.original.room}</span>,
    },
    {
      accessorKey: "school",
      header: "School",
      cell: ({ row }) => {
        const school = schoolMap.get(row.original.school)
        if (!school) return <span className="text-muted-foreground">—</span>
        return (
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{school.abbreviation}</Badge>
            <span className="text-muted-foreground line-clamp-1">{school.name}</span>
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
