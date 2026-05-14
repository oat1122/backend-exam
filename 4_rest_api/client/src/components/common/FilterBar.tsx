import type { ReactNode } from "react"
import { X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type FilterBarProps = {
  children: ReactNode
  onReset?: () => void
  hasActiveFilters?: boolean
  className?: string
}

// Layout wrapper for filter controls. Children are individual filter inputs
// (Input, Select, etc.) — wired via `useSearchParamsState` so filter state
// lives in the URL and is debounced before hitting the API.
//
// Example:
//   const [filters, setFilters] = useSearchParamsState({ name: "" })
//   const debouncedName = useDebounce(filters.name, 300)
//   <FilterBar onReset={() => setFilters({ name: "" })} hasActiveFilters={!!filters.name}>
//     <Input value={filters.name} onChange={(e) => setFilters({ name: e.target.value })} />
//   </FilterBar>
export function FilterBar({ children, onReset, hasActiveFilters, className }: FilterBarProps) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {children}
      {onReset && hasActiveFilters && (
        <Button variant="ghost" size="sm" onClick={onReset}>
          <X className="mr-1 h-4 w-4" /> Reset
        </Button>
      )}
    </div>
  )
}
