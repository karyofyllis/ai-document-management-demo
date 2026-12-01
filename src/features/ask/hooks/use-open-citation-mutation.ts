import { useMutation } from "@tanstack/react-query"
import { DocumentsApi } from "@/features/documents/apis/documents-api"
import { TCitation } from "@/features/ask/data/types"

export const useOpenCitationMutation = (workspaceId: string) =>
  useMutation({
    mutationFn: async (citation: TCitation) => {
      // Open the tab inside the click, or the popup blocker stops it
      const tab = window.open("", "_blank")
      if (!tab) throw new Error("Allow pop-ups to open sources")

      tab.opener = null

      try {
        const { url } = await DocumentsApi.downloadUrl(
          workspaceId,
          citation.documentId,
          "inline"
        )
        const page = citation.page === null ? "" : `#page=${citation.page}`

        tab.location.href = `${url}${page}`
      } catch (error) {
        tab.close()
        throw error
      }
    },
  })
