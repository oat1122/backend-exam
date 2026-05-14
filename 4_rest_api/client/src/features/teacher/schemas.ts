import { z } from "zod"

// Mirrors DRF TeacherSerializer. Gender uses Django TextChoices "M"/"F"
// (see server/apis/models.py).
export const teacherSchema = z.object({
  firstname: z.string().min(1, "Required").max(100),
  lastname: z.string().min(1, "Required").max(100),
  gender: z.enum(["M", "F"], { message: "Select gender" }),
  classrooms: z.array(z.string().uuid()),
})

export type TeacherFormValues = z.infer<typeof teacherSchema>
