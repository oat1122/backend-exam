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

import { useTeacherCreate, useTeacherUpdate } from "../queries"
import { teacherSchema, type TeacherFormValues } from "../schemas"
import type { TeacherDetail } from "../types"

import { ClassroomMultiSelect, SelectedClassroomChips } from "./ClassroomMultiSelect"

const EMPTY_VALUES: TeacherFormValues = {
  firstname: "",
  lastname: "",
  gender: "M",
  classrooms: [],
}

type Props = {
  // If provided → edit mode. Otherwise create.
  teacher?: TeacherDetail
}

export function TeacherForm({ teacher }: Props) {
  const isEdit = !!teacher
  const navigate = useNavigate()

  const form = useForm<TeacherFormValues>({
    resolver: zodResolver(teacherSchema),
    defaultValues: EMPTY_VALUES,
  })

  useEffect(() => {
    if (teacher) {
      form.reset({
        firstname: teacher.firstname,
        lastname: teacher.lastname,
        gender: teacher.gender,
        classrooms: teacher.classrooms.map((c) => c.id),
      })
    }
  }, [teacher, form])

  const create = useTeacherCreate()
  const update = useTeacherUpdate()
  const mutation = isEdit ? update : create

  const onSubmit = (values: TeacherFormValues) => {
    const callbacks = {
      onSuccess: (saved: { id: string }) => {
        toast.success(isEdit ? "Teacher updated" : "Teacher created")
        navigate(`/teacher/${saved.id}`)
      },
      onError: (err: unknown) => toast.error(extractErrorMessage(err)),
    }
    if (isEdit) {
      update.mutate({ id: teacher!.id, ...values }, callbacks)
    } else {
      create.mutate(values, callbacks)
    }
  }

  const selectedClassrooms = form.watch("classrooms")

  return (
    <div className="space-y-6 p-6">
      <PageHeader
        title={isEdit ? "Edit Teacher" : "New Teacher"}
        description={
          isEdit ? "Update teacher information and classroom assignments." : "Add a new teacher and assign classrooms."
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(isEdit ? `/teacher/${teacher!.id}` : "/teacher")}
              disabled={mutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="teacher-form"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? "Saving…" : isEdit ? "Save changes" : "Create teacher"}
            </Button>
          </>
        }
      />

      <Form {...form}>
        <form
          id="teacher-form"
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-6 lg:grid-cols-[2fr_1fr]"
        >
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Personal information</CardTitle>
                <CardDescription>Basic identifying details for the teacher.</CardDescription>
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
                          <Input placeholder="Jane" autoFocus {...field} />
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
                <CardTitle>Classroom assignments</CardTitle>
                <CardDescription>
                  Teachers can be assigned to multiple classrooms across different schools.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <FormField
                  control={form.control}
                  name="classrooms"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Classrooms</FormLabel>
                      <FormControl>
                        <ClassroomMultiSelect
                          value={field.value}
                          onChange={field.onChange}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <SelectedClassroomChips classroomIds={selectedClassrooms} />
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
                  Provide a name and gender. Classroom assignments can be edited any time after
                  creation.
                </p>
                <p>
                  Teachers are not tied directly to a school — their school affiliation flows
                  through assigned classrooms.
                </p>
              </CardContent>
            </Card>
          </aside>
        </form>
      </Form>
    </div>
  )
}
