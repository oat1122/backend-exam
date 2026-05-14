import type { ClassroomSlim } from "../classroom/types"

export type Gender = "M" | "F"

export type Teacher = {
  id: string
  firstname: string
  lastname: string
  gender: Gender
  // List response: classrooms is array of UUIDs. Detail response replaces with ClassroomSlim[].
  classrooms: string[]
  created_at: string
  updated_at: string
}

export type TeacherDetail = Omit<Teacher, "classrooms"> & {
  classrooms: ClassroomSlim[]
}

// Slim shape used when Teacher appears nested inside Classroom detail.
export type TeacherSlim = {
  id: string
  firstname: string
  lastname: string
  gender: Gender
}
