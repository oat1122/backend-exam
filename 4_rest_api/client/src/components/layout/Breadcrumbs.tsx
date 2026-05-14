import { Link, useLocation, useParams } from "react-router-dom"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

const RESOURCE_LABEL: Record<string, string> = {
  school: "Schools",
  classroom: "Classrooms",
  teacher: "Teachers",
  student: "Students",
}

const ACTION_LABEL: Record<string, string> = {
  new: "New",
  edit: "Edit",
}

// Derive crumbs from URL path. Segments map:
//   /                       → Dashboard
//   /school                 → Schools
//   /school/new             → Schools > New
//   /school/:id             → Schools > Detail
//   /school/:id/edit        → Schools > Detail > Edit
export function Breadcrumbs() {
  const { pathname } = useLocation()
  const params = useParams()
  const segments = pathname.split("/").filter(Boolean)

  if (segments.length === 0) {
    return (
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage>Dashboard</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    )
  }

  const crumbs = segments.map((seg, i) => {
    const href = "/" + segments.slice(0, i + 1).join("/")
    let label: string

    if (i === 0 && RESOURCE_LABEL[seg]) {
      label = RESOURCE_LABEL[seg]
    } else if (ACTION_LABEL[seg]) {
      label = ACTION_LABEL[seg]
    } else if (seg === params.id) {
      label = "Detail"
    } else {
      label = seg
    }

    return { href, label, isLast: i === segments.length - 1 }
  })

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((c) => (
          <span key={c.href} className="flex items-center gap-1.5">
            <BreadcrumbItem>
              {c.isLast ? (
                <BreadcrumbPage>{c.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link to={c.href}>{c.label}</Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
            {!c.isLast && <BreadcrumbSeparator />}
          </span>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
