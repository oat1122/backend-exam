import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { PageHeader } from "@/components/common/PageHeader"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { extractErrorMessage } from "@/lib/api"

import { useStudentCreate, useStudentUpdate } from "../queries"
import { studentSchema, type StudentFormValues } from "../schemas"
import type { StudentDetail } from "../types"

import { ClassroomSelect } from "./ClassroomSelect"

const EMPTY_VALUES: StudentFormValues = {
  firstname: "",
  lastname: "",
  gender: "M",
  classroom: "",
}

type Props = {
  // If provided → edit mode. Otherwise create.
  student?: StudentDetail
}

export function StudentForm({ student }: Props) {
  const isEdit = !!student
  const navigate = useNavigate()

  const form = useForm<StudentFormValues>({
    resolver: zodResolver(studentSchema),
    defaultValues: EMPTY_VALUES,
  })

  useEffect(() => {
    if (student) {
      form.reset({
        firstname: student.firstname,
        lastname: student.lastname,
        gender: student.gender,
        classroom: student.classroom.id,
      })
    }
  }, [student, form])

  const create = useStudentCreate()
  const update = useStudentUpdate()
  const mutation = isEdit ? update : create

  const onSubmit = (values: StudentFormValues) => {
    const callbacks = {
      onSuccess: (saved: { id: string }) => {
        toast.success(isEdit ? "Student updated" : "Student created")
        navigate(`/student/${saved.id}`)
      },
      onError: (err: unknown) => toast.error(extractErrorMessage(err)),
    }
    if (isEdit) {
      update.mutate({ id: student!.id, ...values }, callbacks)
    } else {
      create.mutate(values, callbacks)
    }
  }

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title={isEdit ? "Edit Student" : "New Student"}
        description={
          isEdit
            ? "Update student information and classroom assignment."
            : "Add a new student and assign a classroom."
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(isEdit ? `/student/${student!.id}` : "/student")}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" form="student-form" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : isEdit ? "Save changes" : "Create student"}
            </Button>
          </>
        }
      />

      <Form {...form}>
        <form
          id="student-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-6 lg:grid-cols-[2fr_1fr]"
        >
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Personal information</CardTitle>
                <CardDescription>Basic identifying details for the student.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="firstname"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First name</FormLabel>
                        <FormControl>
                          <Input placeholder="Anna" autoFocus {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="lastname"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last name</FormLabel>
                        <FormControl>
                          <Input placeholder="Doe" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="gender"
                  render={({ field }) => (
                    <FormItem className="sm:max-w-[200px]">
                      <FormLabel>Gender</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="M">Male</SelectItem>
                          <SelectItem value="F">Female</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Classroom assignment</CardTitle>
                <CardDescription>
                  A student belongs to exactly one classroom. Choose from any school.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FormField
                  control={form.control}
                  name="classroom"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Classroom</FormLabel>
                      <FormControl>
                        <ClassroomSelect value={field.value} onChange={field.onChange} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>
          </div>

          <aside className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Summary</CardTitle>
              </CardHeader>
              <CardContent className="text-muted-foreground space-y-2 text-sm">
                <p>
                  Provide a name, gender, and the classroom this student belongs to.
                </p>
                <p>
                  Students cannot be enrolled in multiple classrooms — to move a student,
                  edit and pick a different classroom.
                </p>
              </CardContent>
            </Card>
          </aside>
        </form>
      </Form>
    </div>
  )
}
