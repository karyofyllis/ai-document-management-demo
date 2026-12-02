"use client"

import { Button } from "@/shared/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/shared/components/ui/tooltip"
import { TCitation } from "@/ui/ask/data/types"

export interface ICitationButtonProps {
  n: number
  citation: TCitation | null
  disabled?: boolean
  onOpen: (citation: TCitation) => void
}

export function CitationButton({
  n,
  citation,
  disabled = false,
  onOpen,
}: ICitationButtonProps) {
  const handleClick = () => {
    if (citation) onOpen(citation)
  }

  // The model cited a number that was not in the sources
  if (!citation) return <span className="text-muted-foreground">[{n}]</span>

  if (!citation.available) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={<span className="text-muted-foreground tabular-nums" />}
        >
          [{n}]
        </TooltipTrigger>
        <TooltipContent>{citation.label}</TooltipContent>
      </Tooltip>
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="secondary"
            size="xs"
            className="mx-0.5 h-5 min-w-5 px-1 align-baseline tabular-nums"
            disabled={disabled}
            onClick={handleClick}
          />
        }
      >
        {n}
      </TooltipTrigger>
      <TooltipContent>{citation.label}</TooltipContent>
    </Tooltip>
  )
}
