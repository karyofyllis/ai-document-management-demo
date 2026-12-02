// Words that match almost every chunk. The `simple` config keeps them
// (it must, for Greek), so they would rank chunks by filler words
// prettier-ignore
const STOP_WORDS = new Set([
  // English
  "a", "about", "an", "and", "any", "are", "as", "at", "be", "by", "can",
  "do", "does", "for", "from", "has", "have", "how", "i", "if", "in", "is",
  "it", "its", "me", "my", "of", "on", "or", "our", "show", "tell", "that",
  "the", "their", "there", "these", "this", "to", "us", "was", "we", "were",
  "what", "when", "where", "which", "who", "why", "with", "you", "your",
  // Greek
  "αν", "από", "για", "δεν", "είναι", "ένα", "ενός", "η", "θα", "και", "μας",
  "με", "μια", "μου", "να", "ο", "οι", "ότι", "πού", "που", "πως", "πώς",
  "ποια", "ποιο", "ποιος", "σε", "στα", "στη", "στην", "στις", "στο", "στον",
  "στους", "τα", "τι", "τη", "την", "της", "τις", "το", "τον", "του", "τους",
  "των", "ως",
])

// The words worth matching, or none when the question is all filler
export const toSearchTerms = (question: string) => {
  const words = question.toLowerCase().split(/[^\p{L}\p{N}]+/u)

  return [...new Set(words)].filter((w) => w.length > 0 && !STOP_WORDS.has(w))
}
