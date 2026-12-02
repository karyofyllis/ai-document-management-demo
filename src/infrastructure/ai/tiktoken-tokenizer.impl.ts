import { getEncoding, Tiktoken } from "js-tiktoken"
import { ITokenizer } from "@/domain/documents/ports/tokenizer.gateway"
import { injectable } from "@/domain/shared/di"

// cl100k_base is the encoding of text-embedding-3-*
@injectable()
export class TiktokenTokenizer implements ITokenizer {
  private encoding: Tiktoken | null = null

  // Lazy: loading the ranks is not free and the web app rarely needs it
  private getEncoding() {
    if (!this.encoding) this.encoding = getEncoding("cl100k_base")

    return this.encoding
  }

  count(text: string) {
    // Empty disallowed list: "<|endoftext|>" inside a document is plain text, not an error
    return this.getEncoding().encode(text, [], []).length
  }
}
