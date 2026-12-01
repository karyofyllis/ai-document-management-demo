import {
  ALLOWED_UPLOAD_MIME_TYPES,
  isAllowedUploadMimeType,
  TUploadMimeType,
} from "@/domain/documents/entities/document.entity"
import { TPresignedUpload } from "@/features/documents/apis/documents-api"

// Some browsers leave File.type empty (often for .docx)
const EXTENSION_MIME_TYPES: Record<string, TUploadMimeType> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  tif: "image/tiff",
  tiff: "image/tiff",
  webp: "image/webp",
}

export const UPLOAD_ACCEPT = [
  ...ALLOWED_UPLOAD_MIME_TYPES,
  ...Object.keys(EXTENSION_MIME_TYPES).map((ext) => `.${ext}`),
].join(",")

export const resolveMimeType = (file: File): TUploadMimeType | null => {
  if (isAllowedUploadMimeType(file.type)) return file.type

  const extension = file.name.split(".").pop()?.toLowerCase() ?? ""

  return EXTENSION_MIME_TYPES[extension] ?? null
}

export const sha256Hex = async (file: File) => {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer())

  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

// XHR instead of fetch: fetch has no upload progress events
export const putToStorage = (
  file: File,
  upload: TPresignedUpload,
  onProgress: (ratio: number) => void
) =>
  new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.open("PUT", upload.url)
    Object.entries(upload.headers).forEach(([name, value]) => {
      xhr.setRequestHeader(name, value)
    })

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total)
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve()
      reject(new Error("The upload was rejected by storage"))
    }
    xhr.onerror = () => reject(new Error("The upload failed. Try again"))

    xhr.send(file)
  })
