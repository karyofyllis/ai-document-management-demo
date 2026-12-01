export const PROCESS_DOCUMENT_QUEUE = "process-document"

export interface IProcessDocumentJob {
  documentId: string
  workspaceId: string
}
