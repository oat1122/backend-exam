import { z } from "zod"

// Mirrors DRF ClassroomSerializer. PositiveSmallIntegerField caps at 32767 but
// realistic ranges are tighter — adjust if the exam scope requires otherwise.
export const classroomSchema = z.object({
  year: z.coerce
    .number({ message: "Year is required" })
    .int("Whole number")
    .min(1, "Min 1")
    .max(12, "Max 12"),
  room: z.coerce
    .number({ message: "Room is required" })
    .int("Whole number")
    .min(1, "Min 1")
    .max(99, "Max 99"),
  school: z.string().uuid("Select a school"),
})

export type ClassroomFormValues = z.infer<typeof classroomSchema>
