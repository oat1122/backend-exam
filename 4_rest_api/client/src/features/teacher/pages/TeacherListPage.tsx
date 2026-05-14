import { GraduationCap, Plus, Search } from "lucide-react"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { DataTable } from "@/components/common/DataTable"
import { EmptyState } from "@/components/common/EmptyState"
import { FilterBar } from "@/components/common/FilterBar"
import { PageHeader } from "@/components/common/PageHeader"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useClassroomList } from "@/features/classroom/queries"
import { useSchoolList } from "@/features/school/queries"
import { useDebounce } from "@/hooks/useDebounce"
import { useSearchParamsState } from "@/hooks/useSearchParamsState"
import { extractErrorMessage } from "@/lib/api"

import { makeTeacherColumns } from "../columns"
import { useTeacherDelete, useTeacherList } from "../queries"
import type { Gender } from "../types"

const ALL = "__all__"

export function TeacherListPage() {
  const navigate = useNavigate()
  const [filters, setFilters] = useSearchParamsState({
    school: "",
    classroom: "",
    firstname: "",
    lastname: "",
    gender: "",
  })

  const debouncedFirstname = useDebounce(filters.firstname, 300)
  const debouncedLastname = useDebounce(filters.lastname, 300)

  const { data: schoolsData } = useSchoolList()
  // Filter classrooms by selected school so the classroom dropdown stays relevant.
  const { data: classroomsData } = useClassroomList(
    filters.school ? { school: filters.school } : undefined,
  )

  const { data, isLoading, isError, isFetching } = useTeacherList({
    school: filters.school || undefined,
    classroom: filters.classroom || undefined,
    firstname: debouncedFirstname || undefined,
    lastname: debouncedLastname || undefined,
    gender: (filters.gender as Gender) || undefined,
  })

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const del = useTeacherDelete()

  const columns = useMemo(
    () =>
      makeTeacherColumns({
        onEdit: (t) => navigate(`/teacher/${t.id}/edit`),
        onDelete: (t) => setConfirmDeleteId(t.id),
      }),
    [navigate],
  )

  const handleDelete = () => {
    if (!confirmDeleteId) return
    del.mutate(confirmDeleteId, {
      onSuccess: () => {
        toast.success("Teacher deleted")
        setConfirmDeleteId(null)
      },
      onError: (err) => toast.error(extractErrorMessage(err)),
    })
  }

  const total = data?.count ?? 0
  const hasFilters =
    !!filters.school ||
    !!filters.classroom ||
    !!filters.firstname ||
    !!filters.lastname ||
    !!filters.gender

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Teachers"
        description={isLoading ? "Loading…" : `${total} total`}
        actions={
          <Button onClick={() => navigate("/teacher/new")}>
            <Plus className="mr-2 h-4 w-4" /> New Teacher
          </Button>
        }
      />

      <FilterBar
        onReset={() =>
          setFilters({
            school: "",
            classroom: "",
            firstname: "",
            lastname: "",
            gender: "",
          })
        }
        hasActiveFilters={hasFilters}
      >
        <Select
          value={filters.school || ALL}
          onValueChange={(v) =>
            // Reset classroom when school changes — previous classroom may not belong.
            setFilters({ school: v === ALL ? "" : v, classroom: "" })
          }
        >
          <SelectTrigger className="w-56" aria-label="Filter by school">
            <SelectValue placeholder="All schools" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All schools</SelectItem>
            {schoolsData?.items.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                <span className="font-medium">{s.abbreviation}</span>
                <span className="text-muted-foreground ml-2">{s.name}</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filters.classroom || ALL}
          onValueChange={(v) => setFilters({ classroom: v === ALL ? "" : v })}
          disabled={!filters.school}
        >
          <SelectTrigger className="w-48" aria-label="Filter by classroom">
            <SelectValue placeholder="All classrooms" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All classrooms</SelectItem>
            {classroomsData?.items.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                Year {c.year} / Room {c.room}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2" />
          <Input
            placeholder="First name…"
            value={filters.firstname}
            onChange={(e) => setFilters({ firstname: e.target.value })}
            className="w-40 pl-8"
            aria-label="Filter by first name"
          />
        </div>

        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2" />
          <Input
            placeholder="Last name…"
            value={filters.lastname}
            onChange={(e) => setFilters({ lastname: e.target.value })}
            className="w-40 pl-8"
            aria-label="Filter by last name"
          />
        </div>

        <Select
          value={filters.gender || ALL}
          onValueChange={(v) => setFilters({ gender: v === ALL ? "" : v })}
        >
          <SelectTrigger className="w-32" aria-label="Filter by gender">
            <SelectValue placeholder="Any gender" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Any gender</SelectItem>
            <SelectItem value="M">Male</SelectItem>
            <SelectItem value="F">Female</SelectItem>
          </SelectContent>
        </Select>

        {isFetching && !isLoading && (
          <span className="text-muted-foreground text-xs">Updating…</span>
        )}
      </FilterBar>

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        isLoading={isLoading}
        isError={isError}
        onRowClick={(t) => navigate(`/teacher/${t.id}`)}
        emptyState={
          hasFilters ? (
            <EmptyState
              icon={Search}
              title="No matching teachers"
              description="Try adjusting or resetting filters."
            />
          ) : (
            <EmptyState
              icon={GraduationCap}
              title="No teachers yet"
              description="Add a teacher to get started."
              action={
                <Button onClick={() => navigate("/teacher/new")}>
                  <Plus className="mr-2 h-4 w-4" /> New Teacher
                </Button>
              }
            />
          )
        }
      />

      <ConfirmDialog
        open={!!confirmDeleteId}
        onOpenChange={(o) => !o && setConfirmDeleteId(null)}
        title="Delete this teacher?"
        description="This removes the teacher and all classroom assignments."
        onConfirm={handleDelete}
        isLoading={del.isPending}
        confirmText="Delete"
      />
    </div>
  )
}
