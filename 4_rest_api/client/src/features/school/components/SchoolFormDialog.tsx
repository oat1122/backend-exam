import { zodResolver } from "@hookform/resolvers/zod"
import { useEffect } from "react"
import { useForm } from "react-hook-form"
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
import { Textarea } from "@/components/ui/textarea"
import { extractErrorMessage } from "@/lib/api"

import { useSchoolCreate, useSchoolUpdate } from "../queries"
import { schoolSchema, type SchoolFormValues } from "../schemas"
import type { School } from "../types"

const EMPTY_VALUES: SchoolFormValues = { name: "", abbreviation: "", address: "" }

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  // If provided, dialog is in edit mode. Else create mode.
  school?: School
}

export function SchoolFormDialog({ open, onOpenChange, school }: Props) {
  const isEdit = !!school

  const form = useForm<SchoolFormValues>({
    resolver: zodResolver(schoolSchema),
    defaultValues: EMPTY_VALUES,
  })

  // Sync form state when target school changes (e.g. opening dialog for different row).
  useEffect(() => {
    if (school) {
      form.reset({ name: school.name, abbreviation: school.abbreviation, address: school.address })
    } else {
      form.reset(EMPTY_VALUES)
    }
  }, [school, form])

  const create = useSchoolCreate()
  const update = useSchoolUpdate()
  const mutation = isEdit ? update : create

  const onSubmit = (values: SchoolFormValues) => {
    const callbacks = {
      onSuccess: () => {
        toast.success(isEdit ? "School updated" : "School created")
        onOpenChange(false)
      },
      onError: (err: unknown) => toast.error(extractErrorMessage(err)),
    }
    if (isEdit) {
      update.mutate({ id: school!.id, ...values }, callbacks)
    } else {
      create.mutate(values, callbacks)
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Edit school" : "New school"}
      description={isEdit ? "Update school details." : "Create a new school record."}
      onSubmit={form.handleSubmit(onSubmit)}
      isSubmitting={mutation.isPending}
      submitText={isEdit ? "Save changes" : "Create school"}
    >
      <Form {...form}>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input placeholder="Alpha Academy" autoFocus {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="abbreviation"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Abbreviation</FormLabel>
              <FormControl>
                <Input placeholder="AA" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="address"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Address</FormLabel>
              <FormControl>
                <Textarea placeholder="Street, city, …" rows={3} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </Form>
    </FormDialog>
  )
}
