// Only same-origin paths, so ?next= cannot send users to another site
export const toSafeRedirect = (next: string | null | undefined) => {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return "/"

  return next
}
