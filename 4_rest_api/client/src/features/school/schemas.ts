import { z } from "zod"

// Mirrors DRF SchoolSerializer (server/apis/serializers.py). Keep field names
// snake_case to match the API — no converter (clean-code-reuse.md §4.2).
export const schoolSchema = z.object({
  name: z.string().min(1, "Required").max(200),
  abbreviation: z.string().min(1, "Required").max(20),
  address: z.string().max(500),
})

export type SchoolFormValues = z.infer<typeof schoolSchema>
