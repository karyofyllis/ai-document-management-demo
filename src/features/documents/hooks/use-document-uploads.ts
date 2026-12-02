import { useState } from "react"
import { toast } from "sonner"
import { TUploadItem } from "@/features/documents/data/types"
import { useUploadDocumentMutation } from "@/features/documents/hooks/use-upload-document-mutation"
import { DocumentPresenter } from "@/features/documents/lib/document.presenter"
import { resolveMimeType } from "@/features/documents/lib/file-upload"

export const useDocumentUploads = (
  workspaceId: string,
  folderId: string | null,
  maxBytes: number
) => {
  const [items, setItems] = useState<TUploadItem[]>([])
  const uploadMutation = useUploadDocumentMutation(workspaceId, folderId)

  const hasFinished = items.some(
    (i) => i.status === "done" || i.status === "error"
  )

  const updateItem = (id: string, patch: Partial<TUploadItem>) => {
    setItems((s) => s.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  }

  const uploadFile = async (file: File) => {
    const mimeType = resolveMimeType(file)

    if (!mimeType) {
      toast.error(`${file.name}: this file type is not supported`)
      return
    }
    if (file.size > maxBytes) {
      toast.error(
        `${file.name} is larger than ${DocumentPresenter.formatSize(maxBytes)}`
      )
      return
    }

    // One key per picked file: a retried request maps to the same document
    const id = crypto.randomUUID()

    setItems((s) => [
      { id, name: file.name, progress: 0, status: "hashing" },
      ...s,
    ])

    try {
      const { isDuplicate } = await uploadMutation.mutateAsync({
        file,
        mimeType,
        idempotencyKey: id,
        onHashed: () => updateItem(id, { status: "uploading" }),
        onProgress: (ratio) => updateItem(id, { progress: ratio * 100 }),
      })

      updateItem(id, { status: "done", progress: 100 })

      if (isDuplicate) toast.info(`${file.name} is already uploaded`)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed"

      updateItem(id, { status: "error", error: message })
    }
  }

  const handleFiles = (files: File[]) => {
    files.forEach((file) => {
      void uploadFile(file)
    })
  }

  const handleClearFinished = () => {
    setItems((s) =>
      s.filter((i) => i.status === "hashing" || i.status === "uploading")
    )
  }

  return {
    items,
    hasFinished,
    handleFiles,
    handleClearFinished,
  }
}
