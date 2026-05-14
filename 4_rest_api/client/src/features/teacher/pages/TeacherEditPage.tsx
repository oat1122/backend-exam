import { useNavigate, useParams } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

import { TeacherForm } from "../components/TeacherForm"
import { useTeacherDetail } from "../queries"

function LoadingScaffold() {
  return (
    <div className="space-y-6 p-6">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-64" />
    </div>
  )
}

export function TeacherEditPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: teacher, isLoading, isError } = useTeacherDetail(id)

  if (isLoading) return <LoadingScaffold />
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

  return <TeacherForm teacher={teacher} />
}
