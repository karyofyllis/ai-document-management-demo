export interface IExtractedPage {
  // null when the format has no pages (e.g. DOCX)
  page: number | null
  text: string
}

export interface IExtractedText {
  pages: IExtractedPage[]
  pageCount: number | null
}

export interface ITextExtractorGateway {
  extract(bytes: Uint8Array, mimeType: string): Promise<IExtractedText>
}
