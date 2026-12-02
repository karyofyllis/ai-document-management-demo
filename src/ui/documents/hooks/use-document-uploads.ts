import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { TUploadItem } from "@/ui/documents/data/types"
import { useUploadDocumentMutation } from "@/ui/documents/hooks/use-upload-document-mutation"
import { DocumentPresenter } from "@/ui/documents/lib/document.presenter"
import { resolveMimeType } from "@/ui/documents/lib/file-upload"

// Each upload reads the whole file to hash it: a few at a time keeps memory flat
const MAX_PARALLEL_UPLOADS = 3

export type TUploadTarget = {
  workspaceId: string
  // null = workspace root
  folderId: string | null
  maxBytes: number
}

// Lives in the app providers, so uploads survive moving between folders and pages
export const useDocumentUploads = () => {
  const [items, setItems] = useState<TUploadItem[]>([])
  const uploadMutation = useUploadDocumentMutation()
  const queueRef = useRef<(() => Promise<void>)[]>([])
  const activeRef = useRef(0)

  const isActive = items.some(
    (i) =>
      i.status === "waiting" ||
      i.status === "hashing" ||
      i.status === "uploading"
  )
  const hasFinished = items.some(
    (i) => i.status === "done" || i.status === "error"
  )

  const updateItem = (id: string, patch: Partial<TUploadItem>) => {
    setItems((s) => s.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  }

  const runNext = () => {
    while (
      activeRef.current < MAX_PARALLEL_UPLOADS &&
      queueRef.current.length > 0
    ) {
      const task = queueRef.current.shift()

      if (!task) return

      activeRef.current++
      void task().finally(() => {
        activeRef.current--
        runNext()
      })
    }
  }

  const uploadFile = async (id: string, file: File, target: TUploadTarget) => {
    const mimeType = resolveMimeType(file)
    if (!mimeType) return

    updateItem(id, { status: "hashing" })

    try {
      const { isDuplicate } = await uploadMutation.mutateAsync({
        workspaceId: target.workspaceId,
        folderId: target.folderId,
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

  const handleFiles = (files: File[], target: TUploadTarget) => {
    const accepted = files.filter((file) => {
      if (!resolveMimeType(file)) {
        toast.error(`${file.name}: this file type is not supported`)
        return false
      }
      if (file.size > target.maxBytes) {
        toast.error(
          `${file.name} is larger than ${DocumentPresenter.formatSize(target.maxBytes)}`
        )
        return false
      }

      return true
    })

    // One key per picked file: a retried request maps to the same document
    const queued = accepted.map((file) => ({ id: crypto.randomUUID(), file }))

    setItems((s) => [
      ...queued.map(({ id, file }) => ({
        id,
        name: file.name,
        progress: 0,
        status: "waiting" as const,
      })),
      ...s,
    ])

    queued.forEach(({ id, file }) => {
      queueRef.current.push(() => uploadFile(id, file, target))
    })
    runNext()
  }

  const handleClearFinished = () => {
    setItems((s) =>
      s.filter((i) => i.status !== "done" && i.status !== "error")
    )
  }

  // Closing the tab would cut the uploads off
  useEffect(() => {
    if (!isActive) return

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }

    window.addEventListener("beforeunload", handleBeforeUnload)

    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [isActive])

  return {
    items,
    hasFinished,
    handleFiles,
    handleClearFinished,
  }
}
