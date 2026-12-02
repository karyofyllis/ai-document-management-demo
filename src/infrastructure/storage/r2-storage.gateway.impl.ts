import {
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { AppError } from "@/domain/shared/app-error"
import {
  ICreateUploadUrlInput,
  IStorageGateway,
  TContentDisposition,
} from "@/domain/documents/ports/storage.gateway"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

const UPLOAD_URL_TTL_SECONDS = 5 * 60
const DOWNLOAD_URL_TTL_SECONDS = 60

export interface IR2Config {
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
}

// ASCII fallback plus RFC 5987 form, so Greek file names survive
const toContentDisposition = (
  filename: string,
  disposition: TContentDisposition
) => {
  const fallback = filename.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'")
  const encoded = encodeURIComponent(filename)

  return `${disposition}; filename="${fallback}"; filename*=UTF-8''${encoded}`
}

@injectable()
export class R2StorageGateway implements IStorageGateway {
  private readonly client: S3Client
  private readonly bucket: string

  constructor(@inject(INFRA_TOKENS.R2Config) config: IR2Config) {
    this.bucket = config.bucket
    this.client = new S3Client({
      region: "auto",
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      // Default checksums add headers a browser PUT cannot send
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    })
  }

  async createUploadUrl(input: ICreateUploadUrlInput) {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: input.key,
      ContentType: input.contentType,
      ContentLength: input.sizeBytes,
    })
    const url = await getSignedUrl(this.client, command, {
      expiresIn: UPLOAD_URL_TTL_SECONDS,
      signableHeaders: new Set(["content-type", "content-length"]),
    })

    return {
      url,
      headers: { "Content-Type": input.contentType },
      expiresAt: new Date(Date.now() + UPLOAD_URL_TTL_SECONDS * 1000),
    }
  }

  async createDownloadUrl(
    key: string,
    filename: string,
    disposition: TContentDisposition = "attachment"
  ) {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ResponseContentDisposition: toContentDisposition(filename, disposition),
    })

    return await getSignedUrl(this.client, command, {
      expiresIn: DOWNLOAD_URL_TTL_SECONDS,
    })
  }

  async head(key: string) {
    try {
      const object = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: key })
      )

      return {
        sizeBytes: object.ContentLength ?? 0,
        contentType: object.ContentType ?? null,
      }
    } catch (error) {
      if (error instanceof NotFound) return null
      throw error
    }
  }

  async putObject(key: string, bytes: Uint8Array, contentType: string) {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: bytes,
        ContentType: contentType,
      })
    )
  }

  async getObject(key: string) {
    const object = await this.client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key })
    )
    if (!object.Body) {
      throw new AppError("NOT_FOUND", 404, "The stored file is missing")
    }

    return await object.Body.transformToByteArray()
  }
}
