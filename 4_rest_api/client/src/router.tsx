import { lazy } from "react"
import { createBrowserRouter, Navigate } from "react-router-dom"

import { AppShell } from "@/components/layout/AppShell"
import { RouteErrorBoundary } from "@/components/layout/RouteErrorBoundary"

// Pages are lazy-loaded so each feature ships as its own chunk.
// Suspense fallback lives in AppShell (PageSkeleton).
const SchoolListPage = lazy(() =>
  import("@/features/school/pages/SchoolListPage").then((m) => ({ default: m.SchoolListPage })),
)
const SchoolDetailPage = lazy(() =>
  import("@/features/school/pages/SchoolDetailPage").then((m) => ({ default: m.SchoolDetailPage })),
)
const ClassroomListPage = lazy(() =>
  import("@/features/classroom/pages/ClassroomListPage").then((m) => ({ default: m.ClassroomListPage })),
)
const ClassroomDetailPage = lazy(() =>
  import("@/features/classroom/pages/ClassroomDetailPage").then((m) => ({ default: m.ClassroomDetailPage })),
)
const TeacherListPage = lazy(() =>
  import("@/features/teacher/pages/TeacherListPage").then((m) => ({ default: m.TeacherListPage })),
)
const TeacherNewPage = lazy(() =>
  import("@/features/teacher/pages/TeacherNewPage").then((m) => ({ default: m.TeacherNewPage })),
)
const TeacherDetailPage = lazy(() =>
  import("@/features/teacher/pages/TeacherDetailPage").then((m) => ({ default: m.TeacherDetailPage })),
)
const TeacherEditPage = lazy(() =>
  import("@/features/teacher/pages/TeacherEditPage").then((m) => ({ default: m.TeacherEditPage })),
)
const StudentListPage = lazy(() =>
  import("@/features/student/pages/StudentListPage").then((m) => ({ default: m.StudentListPage })),
)
const StudentNewPage = lazy(() =>
  import("@/features/student/pages/StudentNewPage").then((m) => ({ default: m.StudentNewPage })),
)
const StudentDetailPage = lazy(() =>
  import("@/features/student/pages/StudentDetailPage").then((m) => ({ default: m.StudentDetailPage })),
)
const StudentEditPage = lazy(() =>
  import("@/features/student/pages/StudentEditPage").then((m) => ({ default: m.StudentEditPage })),
)
const BoardPage = lazy(() =>
  import("@/features/board/pages/BoardPage").then((m) => ({ default: m.BoardPage })),
)

function NotFound() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        The page you’re looking for doesn’t exist.
      </p>
    </div>
  )
}

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Navigate to="/school" replace /> },

      // School — Dialog pattern (no /new route; create via list page button)
      { path: "school", element: <SchoolListPage /> },
      { path: "school/:id", element: <SchoolDetailPage /> },

      // Classroom — Dialog pattern
      { path: "classroom", element: <ClassroomListPage /> },
      { path: "classroom/:id", element: <ClassroomDetailPage /> },

      // Teacher — Full page form (M2M classrooms)
      { path: "teacher", element: <TeacherListPage /> },
      { path: "teacher/new", element: <TeacherNewPage /> },
      { path: "teacher/:id", element: <TeacherDetailPage /> },
      { path: "teacher/:id/edit", element: <TeacherEditPage /> },

      // Student — Full page form (FK single classroom)
      { path: "student", element: <StudentListPage /> },
      { path: "student/new", element: <StudentNewPage /> },
      { path: "student/:id", element: <StudentDetailPage /> },
      { path: "student/:id/edit", element: <StudentEditPage /> },

      // Board — Drag-and-drop students between classrooms
      { path: "board", element: <BoardPage /> },

      { path: "*", element: <NotFound /> },
    ],
  },
])
