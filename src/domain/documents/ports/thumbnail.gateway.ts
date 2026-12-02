export interface IThumbnailGateway {
  // Types it can render; others keep their file-type icon
  readonly mimeTypes: readonly string[]
  // A small WebP of the first page or the image
  render(bytes: Uint8Array, mimeType: string): Promise<Uint8Array>
}
