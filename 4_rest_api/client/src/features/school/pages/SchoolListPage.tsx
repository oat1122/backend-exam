import { Plus, School as SchoolIcon, Search } from "lucide-react"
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
import { useDebounce } from "@/hooks/useDebounce"
import { useSearchParamsState } from "@/hooks/useSearchParamsState"
import { extractErrorMessage } from "@/lib/api"

import { SchoolFormDialog } from "../components/SchoolFormDialog"
import { makeSchoolColumns } from "../columns"
import { useSchoolDelete, useSchoolList } from "../queries"
import type { School } from "../types"

export function SchoolListPage() {
  const navigate = useNavigate()
  const [filters, setFilters] = useSearchParamsState({ name: "" })
  const debouncedName = useDebounce(filters.name, 300)

  const { data, isLoading, isError, isFetching } = useSchoolList({
    name: debouncedName || undefined,
  })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<School | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const del = useSchoolDelete()

  const columns = useMemo(
    () =>
      makeSchoolColumns({
        onEdit: (school) => {
          setEditing(school)
          setDialogOpen(true)
        },
        onDelete: (school) => setConfirmDeleteId(school.id),
      }),
    [],
  )

  const openCreate = () => {
    setEditing(null)
    setDialogOpen(true)
  }

  const handleDelete = () => {
    if (!confirmDeleteId) return
    del.mutate(confirmDeleteId, {
      onSuccess: () => {
        toast.success("School deleted")
        setConfirmDeleteId(null)
      },
      onError: (err) => toast.error(extractErrorMessage(err)),
    })
  }

  const total = data?.count ?? 0
  const hasFilters = !!filters.name

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title="Schools"
        description={isLoading ? "Loading…" : `${total} total`}
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" /> New School
          </Button>
        }
      />

      <FilterBar
        onReset={() => setFilters({ name: "" })}
        hasActiveFilters={hasFilters}
      >
        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2" />
          <Input
            placeholder="Search by name…"
            value={filters.name}
            onChange={(e) => setFilters({ name: e.target.value })}
            className="w-64 pl-8"
            aria-label="Search schools by name"
          />
        </div>
        {isFetching && !isLoading && (
          <span className="text-muted-foreground text-xs">Updating…</span>
        )}
      </FilterBar>

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        isLoading={isLoading}
        isError={isError}
        onRowClick={(school) => navigate(`/school/${school.id}`)}
        emptyState={
          hasFilters ? (
            <EmptyState
              icon={Search}
              title="No matches"
              description="Try a different search term."
            />
          ) : (
            <EmptyState
              icon={SchoolIcon}
              title="No schools yet"
              description="Get started by creating your first school."
              action={
                <Button onClick={openCreate}>
                  <Plus className="mr-2 h-4 w-4" /> New School
                </Button>
              }
            />
          )
        }
      />

      <SchoolFormDialog
        open={dialogOpen}
        onOpenChange={(o) => {
          setDialogOpen(o)
          if (!o) setEditing(null)
        }}
        school={editing ?? undefined}
      />

      <ConfirmDialog
        open={!!confirmDeleteId}
        onOpenChange={(o) => !o && setConfirmDeleteId(null)}
        title="Delete this school?"
        description="All classrooms and students under this school will also be removed."
        onConfirm={handleDelete}
        isLoading={del.isPending}
        confirmText="Delete"
      />
    </div>
  )
}
