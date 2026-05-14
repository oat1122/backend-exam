import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect } from "react"
import { useForm, type Resolver } from "react-hook-form"
import { toast } from "sonner"

import { FormDialog } from "@/components/common/FormDialog"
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
import { useSchoolList } from "@/features/school/queries"
import { extractErrorMessage } from "@/lib/api"

import { useClassroomCreate, useClassroomUpdate } from "../queries"
import { classroomSchema, type ClassroomFormValues } from "../schemas"
import type { Classroom } from "../types"

const EMPTY_VALUES: ClassroomFormValues = { year: 1, room: 1, school: "" }

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  classroom?: Classroom
  // Pre-select a school when creating from a school's detail page.
  defaultSchoolId?: string
}

export function ClassroomFormDialog({ open, onOpenChange, classroom, defaultSchoolId }: Props) {
  const isEdit = !!classroom

  const form = useForm<ClassroomFormValues>({
    // zodResolver's generic inference breaks when the schema uses `.coerce`
    // (input type ≠ output type). Cast keeps runtime behavior identical.
    resolver: zodResolver(classroomSchema) as unknown as Resolver<ClassroomFormValues>,
    defaultValues: EMPTY_VALUES,
  })

  // Schools list for the dropdown. Stale data is fine — cached from School page if visited.
  const { data: schoolsData, isLoading: schoolsLoading } = useSchoolList()
  const schools = schoolsData?.items ?? []

  useEffect(() => {
    if (classroom) {
      form.reset({ year: classroom.year, room: classroom.room, school: classroom.school })
    } else {
      form.reset({ ...EMPTY_VALUES, school: defaultSchoolId ?? "" })
    }
  }, [classroom, defaultSchoolId, form])

  const create = useClassroomCreate()
  const update = useClassroomUpdate()
  const mutation = isEdit ? update : create

  const onSubmit = (values: ClassroomFormValues) => {
    const callbacks = {
      onSuccess: () => {
        toast.success(isEdit ? "Classroom updated" : "Classroom created")
        onOpenChange(false)
      },
      onError: (err: unknown) => toast.error(extractErrorMessage(err)),
    }
    if (isEdit) {
      update.mutate({ id: classroom!.id, ...values }, callbacks)
    } else {
      create.mutate(values, callbacks)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit classroom" : "New classroom"}
      description={
        isEdit ? "Update classroom details." : "Create a classroom under a school."
      }
      onSubmit={form.handleSubmit(onSubmit)}
      isSubmitting={mutation.isPending}
      submitText={isEdit ? "Save changes" : "Create classroom"}
    >
      <Form {...form}>
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="year"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Year</FormLabel>
                <FormControl>
                  <Input type="number" min={1} max={12} autoFocus {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="room"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Room</FormLabel>
                <FormControl>
                  <Input type="number" min={1} max={99} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="school"
          render={({ field }) => (
            <FormItem>
              <FormLabel>School</FormLabel>
              <Select
                onValueChange={field.onChange}
                value={field.value}
                disabled={schoolsLoading}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue
                      placeholder={schoolsLoading ? "Loading schools…" : "Select a school"}
                    />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {schools.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      <span className="font-medium">{s.abbreviation}</span>
                      <span className="text-muted-foreground ml-2">{s.name}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
      </Form>
    </FormDialog>
  )
}
