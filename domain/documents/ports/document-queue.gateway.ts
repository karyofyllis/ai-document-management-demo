export interface IProcessDocumentInput {
  documentId: string
  workspaceId: string
}

export interface IDocumentQueueGateway {
  // Must dedupe on documentId so repeated calls enqueue one job
  enqueueProcessing(input: IProcessDocumentInput): Promise<void>
}
