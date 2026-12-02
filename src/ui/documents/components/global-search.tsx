"use client"

import {
  CircleNotchIcon,
  FolderSimpleIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/components/ui/command"
import { Kbd } from "@/shared/components/ui/kbd"
import { FileIcon } from "@/ui/documents/components/file-icon"
import { TSearchResult } from "@/ui/documents/data/types"
import { useSearchQuery } from "@/ui/documents/hooks/use-search-query"
import { highlight } from "@/ui/documents/lib/highlight"
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value"

const DEBOUNCE_MS = 200

export interface IGlobalSearchProps {
  workspaceId: string
}

// Box-style search: type to see files and folders from the whole workspace
export function GlobalSearch({ workspaceId }: IGlobalSearchProps) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const debouncedQuery = useDebouncedValue(query.trim(), DEBOUNCE_MS)
  const searchQuery = useSearchQuery(workspaceId, debouncedQuery)

  const term = query.trim()
  const results = searchQuery.data ?? []
  const isSearching = searchQuery.isFetching || term !== debouncedQuery
  const showPanel = isOpen && term.length > 0
  const allResultsHref = `/w/${workspaceId}/search?q=${encodeURIComponent(term)}`

  const handleSelect = (href: string) => {
    setIsOpen(false)
    setQuery("")
    inputRef.current?.blur()
    router.push(href)
  }

  const handleQueryChange = (value: string) => {
    setQuery(value)
    setIsOpen(true)
  }

  const handleBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
    setIsOpen(false)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape") return

    setIsOpen(false)
    inputRef.current?.blur()
  }

  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if (e.key !== "k" || !(e.metaKey || e.ctrlKey)) return

      e.preventDefault()
      inputRef.current?.focus()
    }

    window.addEventListener("keydown", handleShortcut)

    return () => window.removeEventListener("keydown", handleShortcut)
  }, [])

  return (
    <Command
      shouldFilter={false}
      loop
      label="Search files and folders"
      className="relative h-auto w-full max-w-xl overflow-visible rounded-none! bg-transparent p-0"
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    >
      <div className="relative">
        <CommandInput
          ref={inputRef}
          value={query}
          placeholder="Search files and folders"
          wrapperClassName="p-0"
          groupClassName="h-11! rounded-full! border-border! bg-muted/50! shadow-none! transition-colors focus-within:bg-background! *:data-[slot=input-group-addon]:pl-4!"
          className="text-sm"
          onValueChange={handleQueryChange}
          onFocus={() => setIsOpen(true)}
        />
        {!query && (
          <Kbd className="pointer-events-none absolute top-1/2 right-4 hidden -translate-y-1/2 sm:inline-flex">
            ⌘K
          </Kbd>
        )}
      </div>

      {showPanel && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-xl shadow-black/10">
          <CommandList className="max-h-[min(28rem,70svh)] p-2">
            {results.length === 0 && !isSearching && (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                No files or folders match “{term}”.
              </p>
            )}
            {results.length === 0 && isSearching && (
              <p className="flex items-center justify-center gap-2 px-3 py-6 text-sm text-muted-foreground">
                <CircleNotchIcon className="size-4 animate-spin" />
                Searching...
              </p>
            )}

            {results.length > 0 && (
              <CommandGroup>
                {results.map((r) => (
                  <CommandItem
                    key={`${r.kind}:${r.id}`}
                    value={`${r.kind}:${r.id}`}
                    onSelect={() => handleSelect(r.href)}
                  >
                    <ResultRow result={r} query={term} />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            <CommandGroup className="mt-1 border-t pt-1">
              <CommandItem
                value="__all-results"
                className="rounded-xl bg-muted/60"
                onSelect={() => handleSelect(allResultsHref)}
              >
                <MagnifyingGlassIcon />
                <span className="truncate font-medium">{term}</span>
                <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                  View all results
                </span>
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </div>
      )}
    </Command>
  )
}

function ResultRow({
  result,
  query,
}: {
  result: TSearchResult
  query: string
}) {
  return (
    <>
      <FileIcon kind={result.fileKind} className="size-6" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate">
          {highlight(result.name, query).map((part, index) => (
            <span key={index} className={part.isMatch ? "font-semibold" : ""}>
              {part.text}
            </span>
          ))}
        </span>
        <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          <FolderSimpleIcon className="size-3.5 shrink-0" />
          <span className="truncate">{result.locationLabel}</span>
          {result.kind === "document" && (
            <span className="shrink-0">· {result.metaLabel}</span>
          )}
        </span>
      </div>
    </>
  )
}
