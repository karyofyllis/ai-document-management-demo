"use client"

import {
  CaretLeftIcon,
  CaretRightIcon,
  ListBulletsIcon,
  MinusIcon,
  PlusIcon,
  SquaresFourIcon,
} from "@phosphor-icons/react"
import { SortingState } from "@tanstack/react-table"
import { Button } from "@/shared/components/ui/button"
import { Slider } from "@/shared/components/ui/slider"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/shared/components/ui/tooltip"
import { SortMenu } from "@/ui/documents/components/sort-menu"
import {
  TILE_SIZE_ORDER,
  TTileSize,
  TViewMode,
} from "@/ui/documents/hooks/use-view-mode"

export interface IBrowserToolbarProps {
  sorting: SortingState
  viewMode: TViewMode
  tileSize: TTileSize
  isPanelOpen: boolean
  onSortingChange: (sorting: SortingState) => void
  onViewModeChange: (mode: TViewMode) => void
  onTileSizeChange: (size: TTileSize) => void
  onPanelOpenChange: (open: boolean) => void
}

export function BrowserToolbar({
  sorting,
  viewMode,
  tileSize,
  isPanelOpen,
  onSortingChange,
  onViewModeChange,
  onTileSizeChange,
  onPanelOpenChange,
}: IBrowserToolbarProps) {
  const sizeIndex = TILE_SIZE_ORDER.indexOf(tileSize)
  const isGrid = viewMode === "grid"

  const handleSizeStep = (step: number) => {
    const next = TILE_SIZE_ORDER[sizeIndex + step]
    if (next) onTileSizeChange(next)
  }

  const handleSliderChange = (value: number | readonly number[]) => {
    const index = Array.isArray(value) ? value[0] : value
    const next = TILE_SIZE_ORDER[index as number]
    if (next) onTileSizeChange(next)
  }

  return (
    <div className="flex items-center justify-between gap-2 border-b pb-2">
      <SortMenu sorting={sorting} onSortingChange={onSortingChange} />

      <div className="flex items-center gap-1">
        {isGrid && (
          <div className="mr-2 hidden items-center gap-1 sm:flex">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Smaller tiles"
              disabled={sizeIndex === 0}
              onClick={() => handleSizeStep(-1)}
            >
              <MinusIcon />
            </Button>
            <Slider
              className="w-20"
              min={0}
              max={TILE_SIZE_ORDER.length - 1}
              step={1}
              value={[sizeIndex]}
              aria-label="Tile size"
              onValueChange={handleSliderChange}
            />
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Larger tiles"
              disabled={sizeIndex === TILE_SIZE_ORDER.length - 1}
              onClick={() => handleSizeStep(1)}
            >
              <PlusIcon />
            </Button>
          </div>
        )}

        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-sm"
                className="bg-accent text-accent-foreground hover:bg-accent"
                aria-label={
                  isGrid ? "Switch to list view" : "Switch to grid view"
                }
                onClick={() => onViewModeChange(isGrid ? "list" : "grid")}
              />
            }
          >
            {isGrid && <SquaresFourIcon weight="bold" />}
            {!isGrid && <ListBulletsIcon weight="bold" />}
          </TooltipTrigger>
          <TooltipContent>{isGrid ? "Grid view" : "List view"}</TooltipContent>
        </Tooltip>

        <Button
          variant="ghost"
          size="icon-sm"
          className="hidden lg:inline-flex"
          aria-label={isPanelOpen ? "Hide details" : "Show details"}
          aria-expanded={isPanelOpen}
          onClick={() => onPanelOpenChange(!isPanelOpen)}
        >
          {isPanelOpen && <CaretRightIcon />}
          {!isPanelOpen && <CaretLeftIcon />}
        </Button>
      </div>
    </div>
  )
}
