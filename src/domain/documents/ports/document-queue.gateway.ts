export interface IProcessDocumentInput {
  documentId: string
  workspaceId: string
}

export interface IDocumentQueueGateway {
  // Must dedupe on documentId so repeated calls enqueue one job
  enqueueProcessing(input: IProcessDocumentInput): Promise<void>
  // Like enqueueProcessing, but replaces a finished (completed or failed) job
  requeueProcessing(input: IProcessDocumentInput): Promise<void>
}
