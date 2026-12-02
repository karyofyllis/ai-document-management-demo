export interface ICreateUploadUrlInput {
  key: string
  contentType: string
  sizeBytes: number
}

export interface IPresignedUpload {
  url: string
  headers: Record<string, string>
  expiresAt: Date
}

export interface IStoredObject {
  sizeBytes: number
  contentType: string | null
}

// inline opens in the browser (PDF viewer), attachment downloads
export type TContentDisposition = "attachment" | "inline"

export interface IStorageGateway {
  createUploadUrl(input: ICreateUploadUrlInput): Promise<IPresignedUpload>
  createDownloadUrl(
    key: string,
    filename: string,
    disposition?: TContentDisposition
  ): Promise<string>
  head(key: string): Promise<IStoredObject | null>
  getObject(key: string): Promise<Uint8Array>
  // Server-side write (thumbnails); overwrites an existing key
  putObject(key: string, bytes: Uint8Array, contentType: string): Promise<void>
}
