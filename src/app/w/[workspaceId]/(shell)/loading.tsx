import { Skeleton } from "@/shared/components/ui/skeleton"

export default function WorkspaceLoading() {
  return (
    <div className="flex gap-6">
      <div className="flex flex-1 flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-8 w-48" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-8 w-20" />
          </div>
        </div>
        <div className="flex flex-col">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="flex h-12 items-center gap-3 border-b">
              <Skeleton className="size-6 rounded-md" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          ))}
        </div>
      </div>
      <Skeleton className="hidden h-72 w-80 shrink-0 rounded-xl lg:block" />
    </div>
  )
}
