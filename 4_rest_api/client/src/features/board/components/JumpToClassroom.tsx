import { ChevronsUpDown, MoveRight } from "lucide-react"
import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { Classroom } from "@/features/classroom/types"
import type { School } from "@/features/school/types"

export type JumpEntry = {
  classroom: Classroom
  // null in single-mode (no per-school header rendered).
  school: School | null
}

type Props = {
  entries: JumpEntry[]
}

// Cmd/Ctrl+K palette to jump to any classroom by name. Scrolls the matched
// column into view via the `data-classroom-id` attribute attached to each
// ClassroomColumn root.
export function JumpToClassroom({ entries }: Props) {
  const [open, setOpen] = useState(false)

  // Global keyboard shortcut: Cmd/Ctrl+K opens, Esc closes (Command handles Esc).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const handleSelect = (classroomId: string) => {
    const el = document.querySelector<HTMLElement>(
      `[data-classroom-id="${classroomId}"]`,
    )
    if (el) {
      el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" })
      // Brief highlight so the user spots the destination after the scroll.
      el.animate(
        [
          { boxShadow: "0 0 0 0 transparent" },
          {
            boxShadow:
              "0 0 0 4px color-mix(in oklch, var(--primary) 40%, transparent)",
          },
          { boxShadow: "0 0 0 0 transparent" },
        ],
        { duration: 900, easing: "ease-out" },
      )
    }
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-label="Jump to classroom"
          className="gap-2"
        >
          <MoveRight className="h-4 w-4" />
          <span>Jump to…</span>
          <kbd className="bg-muted text-muted-foreground hidden rounded px-1.5 py-0.5 text-[10px] font-medium sm:inline">
            ⌘K
          </kbd>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <Command>
          <CommandInput placeholder="Search classroom or school…" autoFocus />
          <CommandList>
            <CommandEmpty>No classroom found.</CommandEmpty>
            <CommandGroup>
              {entries.map(({ classroom, school }) => {
                const schoolText = school
                  ? `${school.abbreviation} · ${school.name}`
                  : ""
                return (
                  <CommandItem
                    key={classroom.id}
                    value={`${schoolText} Year ${classroom.year} Room ${classroom.room}`}
                    onSelect={() => handleSelect(classroom.id)}
                  >
                    <span className="flex flex-1 items-center justify-between gap-2">
                      <span className="font-medium">
                        Year {classroom.year} / Room {classroom.room}
                      </span>
                      {school && (
                        <span className="text-muted-foreground text-xs">
                          {school.abbreviation}
                        </span>
                      )}
                    </span>
                  </CommandItem>
                )
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
