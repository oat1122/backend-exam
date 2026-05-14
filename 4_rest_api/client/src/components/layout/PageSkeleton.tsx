import { Skeleton } from "@/components/ui/skeleton"

// Suspense fallback while a lazy-loaded page chunk downloads.
// Matches the typical list-page layout to reduce CLS.
export function PageSkeleton() {
  return (
    <div className="space-y-6 p-6">
      <div className="flex items-end justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <Skeleton className="h-9 w-72" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}
