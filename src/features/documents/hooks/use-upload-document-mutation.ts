import { useMutation, useQueryClient } from "@tanstack/react-query"
import { DocumentsApi } from "@/features/documents/apis/documents-api"
import { documentsQueryKey } from "@/features/documents/hooks/use-documents-query"
import { putToStorage, sha256Hex } from "@/features/documents/lib/file-upload"

export type TUploadDocumentInput = {
  file: File
  mimeType: string
  idempotencyKey: string
  onHashed: () => void
  onProgress: (ratio: number) => void
}

export const useUploadDocumentMutation = (
  workspaceId: string,
  folderId: string | null
) => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      file,
      mimeType,
      idempotencyKey,
      onHashed,
      onProgress,
    }: TUploadDocumentInput) => {
      const sha256 = await sha256Hex(file)

      onHashed()

      const request = await DocumentsApi.requestUpload(
        workspaceId,
        {
          name: file.name,
          sizeBytes: file.size,
          mimeType,
          sha256,
          folderId,
        },
        idempotencyKey
      )

      if (request.upload) await putToStorage(file, request.upload, onProgress)

      await DocumentsApi.completeUpload(workspaceId, request.documentId)

      return {
        documentId: request.documentId,
        isDuplicate: request.deduplicated && !request.upload,
      }
    },
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: documentsQueryKey(workspaceId),
      }),
  })
}
