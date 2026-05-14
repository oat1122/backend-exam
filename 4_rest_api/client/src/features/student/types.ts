import type { ClassroomSlim } from "../classroom/types"

export type Gender = "M" | "F"

export type Student = {
  id: string
  firstname: string
  lastname: string
  gender: Gender
  // List response: classroom is a UUID. Detail response replaces with ClassroomSlim.
  classroom: string
  created_at: string
  updated_at: string
}

export type StudentDetail = Omit<Student, "classroom"> & {
  classroom: ClassroomSlim
}

// Slim shape used when Student appears nested inside Classroom detail.
export type StudentSlim = {
  id: string
  firstname: string
  lastname: string
  gender: Gender
}
