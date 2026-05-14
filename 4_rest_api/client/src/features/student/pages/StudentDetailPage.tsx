import { Building2, Pencil, School as SchoolIcon, Trash2 } from "lucide-react"
import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/common/ConfirmDialog"
import { PageHeader } from "@/components/common/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { extractErrorMessage } from "@/lib/api"

import { useStudentDelete, useStudentDetail } from "../queries"

function DetailSkeleton() {
  return (
    <div className="space-y-6 p-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </div>
  )
}

export function StudentDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: student, isLoading, isError } = useStudentDetail(id)

  const [confirmDelete, setConfirmDelete] = useState(false)
  const del = useStudentDelete()

  if (isLoading) return <DetailSkeleton />
  if (isError || !student) {
    return (
      <div className="p-6">
        <p className="text-muted-foreground">Student not found.</p>
        <Button variant="link" onClick={() => navigate("/student")}>
          Back to list
        </Button>
      </div>
    )
  }

  const handleDelete = () => {
    del.mutate(student.id, {
      onSuccess: () => {
        toast.success("Student deleted")
        navigate("/student")
      },
      onError: (err) => toast.error(extractErrorMessage(err)),
    })
  }

  const fullName = `${student.firstname} ${student.lastname}`

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title={fullName}
        description={
          <span className="inline-flex items-center gap-2">
            <Badge variant="outline" className="font-mono">
              {student.gender}
            </Badge>
            <Link
              to={`/school/${student.classroom.school.id}`}
              className="hover:text-foreground hover:underline"
            >
              {student.classroom.school.abbreviation}
            </Link>
            <span className="text-muted-foreground">·</span>
            Year {student.classroom.year} / Room {student.classroom.room}
          </span>
        }
        actions={
          <>
            <Button variant="outline" onClick={() => navigate(`/student/${student.id}/edit`)}>
              <Pencil className="mr-2 h-4 w-4" /> Edit
            </Button>
            <Button variant="destructive" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="mr-2 h-4 w-4" /> Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-[120px_1fr] gap-3">
              <span className="text-muted-foreground">First name</span>
              <span>{student.firstname}</span>
            </div>
            <div className="grid grid-cols-[120px_1fr] gap-3">
              <span className="text-muted-foreground">Last name</span>
              <span>{student.lastname}</span>
            </div>
            <div className="grid grid-cols-[120px_1fr] gap-3">
              <span className="text-muted-foreground">Gender</span>
              <span>{student.gender === "M" ? "Male" : "Female"}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Classroom</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Link
              to={`/school/${student.classroom.school.id}`}
              className="hover:bg-muted/50 -mx-2 flex items-center gap-3 rounded-md px-2 py-1.5"
            >
              <div className="bg-primary/10 text-primary flex h-9 w-9 items-center justify-center rounded-md">
                <SchoolIcon className="h-4 w-4" />
              </div>
              <div>
                <p className="text-muted-foreground text-xs uppercase tracking-wide">School</p>
                <p className="font-medium">
                  <span className="mr-2">{student.classroom.school.abbreviation}</span>
                  <span className="text-muted-foreground">{student.classroom.school.name}</span>
                </p>
              </div>
            </Link>
            <Link
              to={`/classroom/${student.classroom.id}`}
              className="hover:bg-muted/50 -mx-2 flex items-center gap-3 rounded-md px-2 py-1.5"
            >
              <div className="bg-primary/10 text-primary flex h-9 w-9 items-center justify-center rounded-md">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-muted-foreground text-xs uppercase tracking-wide">Classroom</p>
                <p className="font-medium">
                  Year {student.classroom.year} / Room {student.classroom.room}
                </p>
              </div>
            </Link>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this student?"
        description="The student record will be removed."
        onConfirm={handleDelete}
        isLoading={del.isPending}
        confirmText="Delete"
      />
    </div>
  )
}
