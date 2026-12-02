import { useMutation } from "@tanstack/react-query"
import { DocumentsApi } from "@/ui/documents/apis/documents-api"

export const useDownloadDocumentMutation = (workspaceId: string) =>
  useMutation({
    mutationFn: async (documentId: string) => {
      const { url } = await DocumentsApi.downloadUrl(workspaceId, documentId)

      // The URL sends Content-Disposition: attachment, so the page stays
      window.location.assign(url)
    },
  })
