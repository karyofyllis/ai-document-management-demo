import { usePreference } from "@/shared/hooks/use-preference"

export type TViewMode = "list" | "grid"
export type TTileSize = "small" | "medium" | "large"

const VIEW_MODES = ["list", "grid"] as const
const TILE_SIZES = ["small", "medium", "large"] as const

export const TILE_SIZE_ORDER: readonly TTileSize[] = TILE_SIZES

export const useViewMode = () => {
  const [viewMode, setViewMode] = usePreference<TViewMode>(
    "docvault:documents-view",
    VIEW_MODES,
    "grid"
  )
  const [tileSize, setTileSize] = usePreference<TTileSize>(
    "docvault:tile-size",
    TILE_SIZES,
    "medium"
  )
  const [panel, setPanel] = usePreference(
    "docvault:details-panel",
    ["open", "closed"] as const,
    "open"
  )

  return {
    viewMode,
    setViewMode,
    tileSize,
    setTileSize,
    isPanelOpen: panel === "open",
    setPanelOpen: (open: boolean) => setPanel(open ? "open" : "closed"),
  }
}
