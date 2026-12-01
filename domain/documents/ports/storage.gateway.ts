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

export interface IStorageGateway {
  createUploadUrl(input: ICreateUploadUrlInput): Promise<IPresignedUpload>
  createDownloadUrl(key: string, filename: string): Promise<string>
  head(key: string): Promise<IStoredObject | null>
  getObject(key: string): Promise<Uint8Array>
}
