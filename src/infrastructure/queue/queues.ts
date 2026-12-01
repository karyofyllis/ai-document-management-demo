export const PROCESS_DOCUMENT_QUEUE = "process-document"
export const MAINTENANCE_QUEUE = "maintenance"
export const RECONCILE_DOCUMENTS_JOB = "reconcile-documents"

export interface IProcessDocumentJob {
  documentId: string
  workspaceId: string
}
