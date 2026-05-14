import { z } from "zod"

// Mirrors DRF StudentSerializer. Single FK classroom (one student → one classroom).
export const studentSchema = z.object({
  firstname: z.string().min(1, "Required").max(100),
  lastname: z.string().min(1, "Required").max(100),
  gender: z.enum(["M", "F"], { message: "Select gender" }),
  classroom: z.string().uuid("Select a classroom"),
})

export type StudentFormValues = z.infer<typeof studentSchema>
