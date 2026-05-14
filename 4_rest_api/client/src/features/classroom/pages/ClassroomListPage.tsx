import { Building2, Plus } from "lucide-react"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { DataTable } from "@/components/common/DataTable"
import { EmptyState } from "@/components/common/EmptyState"
import { FilterBar } from "@/components/common/FilterBar"
import { PageHeader } from "@/components/common/PageHeader"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useSchoolList } from "@/features/school/queries"
import type { School } from "@/features/school/types"
import { useSearchParamsState } from "@/hooks/useSearchParamsState"
import { extractErrorMessage } from "@/lib/api"

import { ClassroomFormDialog } from "../components/ClassroomFormDialog"
import { makeClassroomColumns } from "../columns"
import { useClassroomDelete, useClassroomList } from "../queries"
import type { Classroom } from "../types"

const ALL = "__all__"

export function ClassroomListPage() {
  const navigate = useNavigate()
  const [filters, setFilters] = useSearchParamsState({ school: "" })

  // Schools for filter dropdown + lookup map for the school column.
  const { data: schoolsData } = useSchoolList()
  const schoolMap = useMemo(() => {
    const m = new Map<string, School>()
    schoolsData?.items.forEach((s) => m.set(s.id, s))
    return m
  }, [schoolsData])

  const { data, isLoading, isError, isFetching } = useClassroomList({
    school: filters.school || undefined,
  })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Classroom | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const del = useClassroomDelete()

  const columns = useMemo(
    () =>
      makeClassroomColumns({
        schoolMap,
        onEdit: (c) => {
          setEditing(c)
          setDialogOpen(true)
        },
        onDelete: (c) => setConfirmDeleteId(c.id),
      }),
    [schoolMap],
  )

  const openCreate = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const handleDelete = () => {
    if (!confirmDeleteId) return
    del.mutate(confirmDeleteId, {
      onSuccess: () => {
        toast.success("Classroom deleted")
        setConfirmDeleteId(null)
      },
      onError: (err) => toast.error(extractErrorMessage(err)),
    })
  }

  const total = data?.count ?? 0
  const hasFilters = !!filters.school

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Classrooms"
        description={isLoading ? "Loading…" : `${total} total`}
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> New Classroom
          </Button>
        }
      />

      <FilterBar
        onReset={() => setFilters({ school: "" })}
        hasActiveFilters={hasFilters}
      >
        <Select
          value={filters.school || ALL}
          onValueChange={(v) => setFilters({ school: v === ALL ? "" : v })}
        >
          <SelectTrigger className="w-72" aria-label="Filter by school">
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
        {isFetching && !isLoading && (
          <span className="text-muted-foreground text-xs">Updating…</span>
        )}
      </FilterBar>

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        isLoading={isLoading}
        isError={isError}
        onRowClick={(c) => navigate(`/classroom/${c.id}`)}
        emptyState={
          hasFilters ? (
            <EmptyState
              icon={Building2}
              title="No classrooms in this school"
              description="Try clearing the filter or create one."
            />
          ) : (
            <EmptyState
              icon={Building2}
              title="No classrooms yet"
              description="Create your first classroom to get started."
              action={
                <Button onClick={openCreate}>
                  <Plus className="mr-2 h-4 w-4" /> New Classroom
                </Button>
              }
            />
          )
        }
      />

      <ClassroomFormDialog
        open={dialogOpen}
        onOpenChange={(o) => {
          setDialogOpen(o)
          if (!o) setEditing(null)
        }}
        classroom={editing ?? undefined}
        defaultSchoolId={filters.school || undefined}
      />

      <ConfirmDialog
        open={!!confirmDeleteId}
        onOpenChange={(o) => !o && setConfirmDeleteId(null)}
        title="Delete this classroom?"
        description="All students in this classroom will also be removed."
        onConfirm={handleDelete}
        isLoading={del.isPending}
        confirmText="Delete"
      />
    </div>
  )
}
