import { Building2, Pencil, Trash2 } from "lucide-react"
import { useMemo, useState } from "react"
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

import { useTeacherDelete, useTeacherDetail } from "../queries"
import type { TeacherDetail } from "../types"

function DetailSkeleton() {
  return (
    <div className="space-y-6 p-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </div>
  )
}

function ClassroomsBySchool({ classrooms }: { classrooms: TeacherDetail["classrooms"] }) {
  // Group classrooms by school for a clearer affiliation view.
  const grouped = useMemo(() => {
    const map = new Map<string, { school: TeacherDetail["classrooms"][number]["school"]; items: TeacherDetail["classrooms"] }>()
    for (const c of classrooms) {
      const entry = map.get(c.school.id) ?? { school: c.school, items: [] }
      entry.items.push(c)
      map.set(c.school.id, entry)
    }
    return Array.from(map.values())
  }, [classrooms])

  if (grouped.length === 0) {
    return (
      <EmptyState
        icon={Building2}
        title="No classroom assignments"
        description="Edit this teacher to assign classrooms."
      />
    )
  }

  return (
    <div className="space-y-4">
      {grouped.map(({ school, items }) => (
        <div key={school.id} className="space-y-2">
          <Link
            to={`/school/${school.id}`}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-xs uppercase tracking-wide hover:underline"
          >
            <Badge variant="secondary">{school.abbreviation}</Badge>
            {school.name}
          </Link>
          <div className="flex flex-wrap gap-2">
            {items.map((c) => (
              <Link
                key={c.id}
                to={`/classroom/${c.id}`}
                className="border-border bg-card hover:bg-muted/50 rounded-md border px-3 py-1.5 text-sm transition-colors"
              >
                Year {c.year} <span className="text-muted-foreground">/</span> Room {c.room}
              </Link>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function TeacherDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: teacher, isLoading, isError } = useTeacherDetail(id)

  const [confirmDelete, setConfirmDelete] = useState(false)
  const del = useTeacherDelete()

  if (isLoading) return <DetailSkeleton />
  if (isError || !teacher) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Teacher not found.</p>
        <Button variant="link" onClick={() => navigate("/teacher")}>
          Back to list
        </Button>
      </div>
    )
  }

  const handleDelete = () => {
    del.mutate(teacher.id, {
      onSuccess: () => {
        toast.success("Teacher deleted")
        navigate("/teacher")
      },
      onError: (err) => toast.error(extractErrorMessage(err)),
    })
  }

  const fullName = `${teacher.firstname} ${teacher.lastname}`

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title={fullName}
        description={
          <span className="inline-flex items-center gap-2">
            <Badge variant="outline" className="font-mono">
              {teacher.gender}
            </Badge>
            {teacher.classrooms.length} classroom{teacher.classrooms.length === 1 ? "" : "s"}
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => navigate(`/teacher/${teacher.id}/edit`)}>
              <Pencil className="mr-2 h-4 w-4" /> Edit
            </Button>
            <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="mr-2 h-4 w-4" /> Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-[120px_1fr] gap-3">
              <span className="text-muted-foreground">First name</span>
              <span>{teacher.firstname}</span>
            </div>
            <div className="grid grid-cols-[120px_1fr] gap-3">
              <span className="text-muted-foreground">Last name</span>
              <span>{teacher.lastname}</span>
            </div>
            <div className="grid grid-cols-[120px_1fr] gap-3">
              <span className="text-muted-foreground">Gender</span>
              <span>{teacher.gender === "M" ? "Male" : "Female"}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Classroom assignments</CardTitle>
          </CardHeader>
          <CardContent>
            <ClassroomsBySchool classrooms={teacher.classrooms} />
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this teacher?"
        description="This removes the teacher and all classroom assignments."
        onConfirm={handleDelete}
        isLoading={del.isPending}
        confirmText="Delete"
      />
    </div>
  )
}
