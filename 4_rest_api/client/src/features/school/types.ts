export type School = {
  id: string
  name: string
  abbreviation: string
  address: string
  created_at: string
  updated_at: string
}

export type SchoolDetail = School & {
  classroom_count: number
  teacher_count: number
  student_count: number
}

// Slim shape used when a School appears nested inside another resource
// (Classroom detail, Teacher classrooms, Student classroom). Mirrors
// SchoolSlimSerializer in server/apis/serializers.py.
export type SchoolSlim = {
  id: string
  name: string
  abbreviation: string
}
