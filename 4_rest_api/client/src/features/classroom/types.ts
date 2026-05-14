import type { SchoolSlim } from "../school/types"
import type { StudentSlim } from "../student/types"
import type { TeacherSlim } from "../teacher/types"

export type Classroom = {
  id: string
  year: number
  room: number
  // List response: school is just a UUID. Detail response replaces with SchoolSlim.
  school: string
  created_at: string
  updated_at: string
}

export type ClassroomDetail = Omit<Classroom, "school"> & {
  school: SchoolSlim
  teachers: TeacherSlim[]
  students: StudentSlim[]
}

// Slim shape used when a Classroom appears nested inside Teacher/Student detail.
export type ClassroomSlim = {
  id: string
  year: number
  room: number
  school: SchoolSlim
}
