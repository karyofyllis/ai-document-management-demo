import { IRetrievedChunk } from "@/domain/ask/entities/source.entity"
import { IReaderScope } from "@/domain/documents/entities/document-access.entity"

// Both searches apply the reader's ACL inside the query, best match first
export interface IRetrieverGateway {
  vectorSearch(
    scope: IReaderScope,
    embedding: number[],
    limit: number
  ): Promise<IRetrievedChunk[]>
  textSearch(
    scope: IReaderScope,
    query: string,
    limit: number
  ): Promise<IRetrievedChunk[]>
}
