"use client"

import { usePathname, useRouter } from "next/navigation"
import { useTransition } from "react"
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/shared/components/ui/toggle-group"
import { TUsageRangeOption } from "@/ui/usage/data/types"

export interface IUsageRangeToggleProps {
  value: string
  options: TUsageRangeOption[]
}

export function UsageRangeToggle({ value, options }: IUsageRangeToggleProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [isPending, startTransition] = useTransition()

  const handleChange = (values: string[]) => {
    const next = values[0]
    if (!next || next === value) return

    startTransition(() => {
      router.push(`${pathname}?range=${next}`)
    })
  }

  return (
    <ToggleGroup
      variant="outline"
      spacing={0}
      value={[value]}
      onValueChange={handleChange}
      disabled={isPending}
      aria-label="Date range"
    >
      {options.map((opt) => (
        <ToggleGroupItem key={opt.value} value={opt.value}>
          {opt.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
