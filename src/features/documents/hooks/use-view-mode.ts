import { useCallback, useSyncExternalStore } from "react"

export type TViewMode = "list" | "grid"

const STORAGE_KEY = "docvault:documents-view"
const CHANGE_EVENT = "docvault:documents-view-change"

// Used when storage is blocked (private mode, previews)
let memoryMode: TViewMode = "list"

const readMode = (): TViewMode => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === "grid" || stored === "list") return stored

    return memoryMode
  } catch {
    return memoryMode
  }
}

const readServerMode = (): TViewMode => "list"

const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onChange)

  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

// Per viewer convenience; "list" on the server so the markup hydrates
export const useViewMode = () => {
  const viewMode = useSyncExternalStore(subscribe, readMode, readServerMode)

  const setViewMode = useCallback((mode: TViewMode) => {
    memoryMode = mode

    try {
      localStorage.setItem(STORAGE_KEY, mode)
    } catch {
      // Not saved; memoryMode keeps it for this tab
    }

    window.dispatchEvent(new Event(CHANGE_EVENT))
  }, [])

  return {
    viewMode,
    setViewMode,
  }
}
