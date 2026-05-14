import { useNavigate, useParams } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

import { StudentForm } from "../components/StudentForm"
import { useStudentDetail } from "../queries"

function LoadingScaffold() {
  return (
    <div className="space-y-6 p-6">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-64" />
    </div>
  )
}

export function StudentEditPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: student, isLoading, isError } = useStudentDetail(id)

  if (isLoading) return <LoadingScaffold />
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

  return <StudentForm student={student} />
}
