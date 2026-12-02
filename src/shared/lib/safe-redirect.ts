const BASE = "http://docvault.local"

// Only same-origin paths, so ?next= cannot send users to another site
export const toSafeRedirect = (next: string | null | undefined) => {
  if (!next || !next.startsWith("/")) return "/"

  // Browsers read "\" as "/" and drop tabs and newlines, so "/\evil.test" is //evil.test
  if (/[\\\u0000-\u001f\u007f]/.test(next)) return "/"

  const url = new URL(next, BASE)
  if (url.origin !== BASE) return "/"

  return `${url.pathname}${url.search}${url.hash}`
}
