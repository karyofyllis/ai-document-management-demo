import { toast } from "sonner"
import { useDownloadDocumentMutation } from "@/ui/documents/hooks/use-download-document-mutation"

// Download with an error toast, plus the id in flight to disable its buttons
export const useDownloadDocument = (workspaceId: string) => {
  const downloadMutation = useDownloadDocumentMutation(workspaceId)

  const downloadingId = downloadMutation.isPending
    ? downloadMutation.variables
    : null

  const handleDownload = (documentId: string) => {
    downloadMutation.mutate(documentId, {
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  return {
    downloadingId,
    handleDownload,
  }
}
