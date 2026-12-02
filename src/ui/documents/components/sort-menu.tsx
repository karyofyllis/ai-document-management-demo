"use client"

import {
  ArrowDownIcon,
  ArrowUpIcon,
  CaretDownIcon,
} from "@phosphor-icons/react"
import { SortingState } from "@tanstack/react-table"
import { Button } from "@/shared/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
import { SORT_OPTIONS } from "@/ui/documents/hooks/use-sorted-items"

export interface ISortMenuProps {
  sorting: SortingState
  onSortingChange: (sorting: SortingState) => void
}

export function SortMenu({ sorting, onSortingChange }: ISortMenuProps) {
  const current = sorting[0] ?? { id: "name", desc: false }
  const label =
    SORT_OPTIONS.find((o) => o.id === current.id)?.label ??
    SORT_OPTIONS[0].label

  const handleColumnChange = (id: string) => {
    onSortingChange([{ id, desc: current.desc }])
  }

  const handleDirectionChange = (direction: string) => {
    onSortingChange([{ id: current.id, desc: direction === "desc" }])
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="font-semibold tracking-wide text-primary uppercase hover:text-primary"
          />
        }
      >
        {current.desc && <ArrowDownIcon weight="bold" />}
        {!current.desc && <ArrowUpIcon weight="bold" />}
        {label}
        <CaretDownIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Sort by</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={current.id}
            onValueChange={handleColumnChange}
          >
            {SORT_OPTIONS.map((o) => (
              <DropdownMenuRadioItem key={o.id} value={o.id}>
                {o.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={current.desc ? "desc" : "asc"}
          onValueChange={handleDirectionChange}
        >
          <DropdownMenuRadioItem value="asc">
            <ArrowUpIcon />
            Ascending
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="desc">
            <ArrowDownIcon />
            Descending
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
