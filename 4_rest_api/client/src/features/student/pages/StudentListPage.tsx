import { Plus, Search, Users } from "lucide-react"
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
import type { Classroom } from "@/features/classroom/types"
import { useSchoolList } from "@/features/school/queries"
import type { School } from "@/features/school/types"
import { useDebounce } from "@/hooks/useDebounce"
import { useSearchParamsState } from "@/hooks/useSearchParamsState"
import { extractErrorMessage } from "@/lib/api"

import { makeStudentColumns } from "../columns"
import { useStudentDelete, useStudentList } from "../queries"
import type { Gender } from "../types"

const ALL = "__all__"

export function StudentListPage() {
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
  // Classrooms — both for filter dropdown (filtered by school) and lookup map (all).
  const { data: filteredClassroomsData } = useClassroomList(
    filters.school ? { school: filters.school } : undefined,
  )
  const { data: allClassroomsData } = useClassroomList()

  const schoolMap = useMemo(() => {
    const m = new Map<string, School>()
    schoolsData?.items.forEach((s) => m.set(s.id, s))
    return m
  }, [schoolsData])

  const classroomMap = useMemo(() => {
    const m = new Map<string, Classroom>()
    allClassroomsData?.items.forEach((c) => m.set(c.id, c))
    return m
  }, [allClassroomsData])

  const { data, isLoading, isError, isFetching } = useStudentList({
    school: filters.school || undefined,
    classroom: filters.classroom || undefined,
    firstname: debouncedFirstname || undefined,
    lastname: debouncedLastname || undefined,
    gender: (filters.gender as Gender) || undefined,
  })

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const del = useStudentDelete()

  const columns = useMemo(
    () =>
      makeStudentColumns({
        classroomMap,
        schoolMap,
        onEdit: (s) => navigate(`/student/${s.id}/edit`),
        onDelete: (s) => setConfirmDeleteId(s.id),
      }),
    [classroomMap, schoolMap, navigate],
  )

  const handleDelete = () => {
    if (!confirmDeleteId) return
    del.mutate(confirmDeleteId, {
      onSuccess: () => {
        toast.success("Student deleted")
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
        title="Students"
        description={isLoading ? "Loading…" : `${total} total`}
        actions={
          <Button onClick={() => navigate("/student/new")}>
            <Plus className="mr-2 h-4 w-4" /> New Student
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
            {filteredClassroomsData?.items.map((c) => (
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
        onRowClick={(s) => navigate(`/student/${s.id}`)}
        emptyState={
          hasFilters ? (
            <EmptyState
              icon={Search}
              title="No matching students"
              description="Try adjusting or resetting filters."
            />
          ) : (
            <EmptyState
              icon={Users}
              title="No students yet"
              description="Add a student to get started."
              action={
                <Button onClick={() => navigate("/student/new")}>
                  <Plus className="mr-2 h-4 w-4" /> New Student
                </Button>
              }
            />
          )
        }
      />

      <ConfirmDialog
        open={!!confirmDeleteId}
        onOpenChange={(o) => !o && setConfirmDeleteId(null)}
        title="Delete this student?"
        description="The student record will be removed."
        onConfirm={handleDelete}
        isLoading={del.isPending}
        confirmText="Delete"
      />
    </div>
  )
}
