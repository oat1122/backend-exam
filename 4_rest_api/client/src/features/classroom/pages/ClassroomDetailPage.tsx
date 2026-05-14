import { GraduationCap, Pencil, Trash2, Users } from "lucide-react"
import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { EmptyState } from "@/components/common/EmptyState"
import { PageHeader } from "@/components/common/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { extractErrorMessage } from "@/lib/api"

import { ClassroomFormDialog } from "../components/ClassroomFormDialog"
import { useClassroomDelete, useClassroomDetail } from "../queries"
import type { ClassroomDetail } from "../types"

function DetailSkeleton() {
  return (
    <div className="space-y-6 p-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    </div>
  )
}

function PersonRow({
  to,
  name,
  gender,
}: {
  to: string
  name: string
  gender: "M" | "F"
}) {
  return (
    <Link
      to={to}
      className="hover:bg-muted/50 flex items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors"
    >
      <span className="font-medium">{name}</span>
      <Badge variant="outline" className="font-mono text-[10px]">
        {gender}
      </Badge>
    </Link>
  )
}

function TeachersCard({ teachers }: { teachers: ClassroomDetail["teachers"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4" /> Teachers
          <Badge variant="secondary" className="ml-auto tabular-nums">
            {teachers.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {teachers.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No teachers assigned"
            description="Assign teachers from the Teachers page."
          />
        ) : (
          <ul className="space-y-1">
            {teachers.map((t) => (
              <li key={t.id}>
                <PersonRow
                  to={`/teacher/${t.id}`}
                  name={`${t.firstname} ${t.lastname}`}
                  gender={t.gender}
                />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function StudentsCard({ students }: { students: ClassroomDetail["students"] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-4 w-4" /> Students
          <Badge variant="secondary" className="ml-auto tabular-nums">
            {students.length}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {students.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students yet"
            description="Add students from the Students page."
          />
        ) : (
          <ul className="space-y-1">
            {students.map((s) => (
              <li key={s.id}>
                <PersonRow
                  to={`/student/${s.id}`}
                  name={`${s.firstname} ${s.lastname}`}
                  gender={s.gender}
                />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export function ClassroomDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: classroom, isLoading, isError } = useClassroomDetail(id)

  const [editOpen, setEditOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const del = useClassroomDelete()

  if (isLoading) return <DetailSkeleton />
  if (isError || !classroom) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Classroom not found.</p>
        <Button variant="link" onClick={() => navigate("/classroom")}>
          Back to list
        </Button>
      </div>
    )
  }

  const handleDelete = () => {
    del.mutate(classroom.id, {
      onSuccess: () => {
        toast.success("Classroom deleted")
        navigate("/classroom")
      },
      onError: (err) => toast.error(extractErrorMessage(err)),
    })
  }

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title={`Year ${classroom.year} / Room ${classroom.room}`}
        description={
          <Link
            to={`/school/${classroom.school.id}`}
            className="hover:text-foreground hover:underline"
          >
            {classroom.school.abbreviation} — {classroom.school.name}
          </Link>
        }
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

      <div className="grid gap-4 md:grid-cols-2">
        <TeachersCard teachers={classroom.teachers} />
        <StudentsCard students={classroom.students} />
      </div>

      <ClassroomFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        classroom={{
          id: classroom.id,
          year: classroom.year,
          room: classroom.room,
          school: classroom.school.id,
          created_at: classroom.created_at,
          updated_at: classroom.updated_at,
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this classroom?"
        description="All students in this classroom will also be removed."
        onConfirm={handleDelete}
        isLoading={del.isPending}
        confirmText="Delete"
      />
    </div>
  )
}
