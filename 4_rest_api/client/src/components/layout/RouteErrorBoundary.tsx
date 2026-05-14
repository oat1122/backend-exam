import { AlertTriangle } from "lucide-react"
import { isRouteErrorResponse, useNavigate, useRouteError } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

// Route-level error boundary. Catches render errors and loader/lazy errors
// thrown anywhere under the AppShell route. Reachable via React Router's
// errorElement.
export function RouteErrorBoundary() {
  const error = useRouteError()
  const navigate = useNavigate()

  const status = isRouteErrorResponse(error) ? error.status : null
  const title = status === 404 ? "Page not found" : "Something went wrong"
  const detail =
    error instanceof Error
      ? error.message
      : isRouteErrorResponse(error)
        ? error.statusText
        : "An unexpected error occurred."

  return (
    <div className="min-h-svh p-6">
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <div className="bg-destructive/10 text-destructive flex h-10 w-10 items-center justify-center rounded-md">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{detail}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button onClick={() => navigate(-1)}>Go back</Button>
          <Button variant="outline" onClick={() => navigate("/")}>
            Home
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
