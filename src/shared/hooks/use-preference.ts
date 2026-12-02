import { useCallback, useSyncExternalStore } from "react"

const CHANGE_EVENT = "docvault:preference-change"

// Used when storage is blocked (private mode, previews)
const memory = new Map<string, string>()

const read = (key: string) => {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null
  } catch {
    return memory.get(key) ?? null
  }
}

const subscribe = (onChange: () => void) => {
  window.addEventListener(CHANGE_EVENT, onChange)
  window.addEventListener("storage", onChange)

  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

// A per-viewer setting in localStorage; the fallback on the server and first paint
export const usePreference = <T extends string>(
  key: string,
  options: readonly T[],
  fallback: T
) => {
  const getSnapshot = () => {
    const stored = read(key)

    return options.includes(stored as T) ? (stored as T) : fallback
  }

  const value = useSyncExternalStore(subscribe, getSnapshot, () => fallback)

  const setValue = useCallback(
    (next: T) => {
      memory.set(key, next)

      try {
        localStorage.setItem(key, next)
      } catch {
        // Not saved; memory keeps it for this tab
      }

      window.dispatchEvent(new Event(CHANGE_EVENT))
    },
    [key]
  )

  return [value, setValue] as const
}
