import { Building2, GraduationCap, Pencil, Trash2, Users } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { PageHeader } from "@/components/common/PageHeader"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { extractErrorMessage } from "@/lib/api"

import { SchoolFormDialog } from "../components/SchoolFormDialog"
import { useSchoolDelete, useSchoolDetail } from "../queries"

function StatCard({
  icon: Icon,
  label,
  value,
  to,
}: {
  icon: LucideIcon
  label: string
  value: number
  to?: string
}) {
  const body = (
    <CardContent className="flex items-center gap-4 p-5">
      <div className="bg-primary/10 text-primary flex h-10 w-10 items-center justify-center rounded-md">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <p className="text-muted-foreground text-xs tracking-wide uppercase">{label}</p>
        <p className="text-2xl leading-none font-semibold tabular-nums">{value}</p>
      </div>
    </CardContent>
  )

  if (to) {
    return (
      <Link to={to} className="block">
        <Card className="hover:bg-muted/40 transition-colors">{body}</Card>
      </Link>
    )
  }
  return <Card>{body}</Card>
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-4 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground break-words">{value || "—"}</span>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="space-y-6 p-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
      <Skeleton className="h-40" />
    </div>
  )
}

export function SchoolDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: school, isLoading, isError } = useSchoolDetail(id)

  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const del = useSchoolDelete()

  if (isLoading) return <DetailSkeleton />
  if (isError || !school) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">School not found.</p>
        <Button variant="link" onClick={() => navigate("/school")}>
          Back to list
        </Button>
      </div>
    )
  }

  const handleDelete = () => {
    del.mutate(school.id, {
      onSuccess: () => {
        toast.success("School deleted")
        navigate("/school")
      },
      onError: (err) => toast.error(extractErrorMessage(err)),
    })
  }

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title={school.name}
        description={school.abbreviation}
        actions={
          <>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="mr-2 h-4 w-4" /> Edit
            </Button>
            <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="mr-2 h-4 w-4" /> Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={Building2}
          label="Classrooms"
          value={school.classroom_count}
          to={`/classroom?school=${school.id}`}
        />
        <StatCard
          icon={GraduationCap}
          label="Teachers"
          value={school.teacher_count}
          to={`/teacher?school=${school.id}`}
        />
        <StatCard
          icon={Users}
          label="Students"
          value={school.student_count}
          to={`/student?school=${school.id}`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <DetailField label="Name" value={school.name} />
          <DetailField label="Abbreviation" value={school.abbreviation} />
          <DetailField label="Address" value={school.address} />
        </CardContent>
      </Card>

      <SchoolFormDialog open={editOpen} onOpenChange={setEditOpen} school={school} />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this school?"
        description="All classrooms and students under this school will also be removed."
        onConfirm={handleDelete}
        isLoading={del.isPending}
        confirmText="Delete"
      />
    </div>
  )
}
