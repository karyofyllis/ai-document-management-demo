export type THighlightPart = { text: string; isMatch: boolean }

// Splits text around every case-insensitive match of the query
export const highlight = (text: string, query: string): THighlightPart[] => {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return [{ text, isMatch: false }]

  const haystack = text.toLocaleLowerCase()
  const parts: THighlightPart[] = []
  let start = 0
  let index = haystack.indexOf(needle)

  while (index !== -1) {
    if (index > start)
      parts.push({ text: text.slice(start, index), isMatch: false })
    parts.push({
      text: text.slice(index, index + needle.length),
      isMatch: true,
    })
    start = index + needle.length
    index = haystack.indexOf(needle, start)
  }

  if (start < text.length)
    parts.push({ text: text.slice(start), isMatch: false })

  return parts
}
