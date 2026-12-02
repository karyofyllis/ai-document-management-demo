import { getEncoding, Tiktoken } from "js-tiktoken"
import { ITokenizer } from "@/domain/documents/ports/tokenizer.gateway"
import { injectable } from "@/domain/shared/di"

// js-tiktoken's BPE is quadratic in a run without spaces (CJK, base64):
// 12,800 CJK characters take about a minute. Long runs are counted in slices;
// each cut adds at most a token, so counts stay a safe upper bound.
const LONG_RUN = /\S{33,}/g
const RUN_SLICE = 32

// cl100k_base is the encoding of text-embedding-3-*
@injectable()
export class TiktokenTokenizer implements ITokenizer {
  private encoding: Tiktoken | null = null

  // Lazy: loading the ranks is not free and the web app rarely needs it
  private getEncoding() {
    if (!this.encoding) this.encoding = getEncoding("cl100k_base")

    return this.encoding
  }

  private encodedLength(text: string) {
    // Empty disallowed list: "<|endoftext|>" inside a document is plain text, not an error
    return this.getEncoding().encode(text, [], []).length
  }

  count(text: string) {
    let total = 0
    let last = 0

    for (const match of text.matchAll(LONG_RUN)) {
      total += this.encodedLength(text.slice(last, match.index))

      for (let i = 0; i < match[0].length; i += RUN_SLICE) {
        total += this.encodedLength(match[0].slice(i, i + RUN_SLICE))
      }

      last = match.index + match[0].length
    }

    return total + this.encodedLength(text.slice(last))
  }
}
