import { and, asc, cosineDistance, desc, eq, sql, SQL } from "drizzle-orm"
import { chunks, documents } from "@/db/schema"
import { IRetrievedChunk } from "@/domain/ask/entities/source.entity"
import { IRetrieverGateway } from "@/domain/ask/ports/retriever.gateway"
import { IReaderScope } from "@/domain/documents/entities/document-access.entity"
import { toSearchTerms } from "@/infrastructure/ask/search-terms"
import { TDb } from "@/infrastructure/db/client"
import { readableWhere } from "@/infrastructure/documents/drizzle-document.repository.impl"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

const chunkColumns = {
  chunkId: chunks.id,
  documentId: chunks.documentId,
  title: documents.title,
  page: chunks.page,
  ordinal: chunks.ordinal,
  content: chunks.content,
}

// ACL and tenant filter live in the same query as the ranking
const searchableWhere = (scope: IReaderScope, condition: SQL) =>
  and(
    eq(chunks.workspaceId, scope.workspaceId),
    readableWhere(scope),
    eq(documents.status, "ready"),
    condition
  )

@injectable()
export class DrizzleRetrieverGateway implements IRetrieverGateway {
  constructor(@inject(INFRA_TOKENS.Db) private readonly db: TDb) {}

  async vectorSearch(
    scope: IReaderScope,
    embedding: number[],
    limit: number
  ): Promise<IRetrievedChunk[]> {
    const distance = cosineDistance(chunks.embedding, embedding)

    return await this.db.transaction(async (tx) => {
      // Without it HNSW returns its top ef_search rows before the ACL filter
      // runs, so a reader with few allowed documents could get nothing back
      await tx.execute(sql`set local hnsw.iterative_scan = strict_order`)
      // The default (20,000) can run out before a small workspace's rows show up
      await tx.execute(sql`set local hnsw.max_scan_tuples = 100000`)

      return await tx
        .select(chunkColumns)
        .from(chunks)
        .innerJoin(documents, eq(documents.id, chunks.documentId))
        .where(searchableWhere(scope, sql`${chunks.embedding} is not null`))
        .orderBy(asc(distance))
        .limit(limit)
    })
  }

  async textSearch(
    scope: IReaderScope,
    query: string,
    limit: number
  ): Promise<IRetrievedChunk[]> {
    const terms = toSearchTerms(query)
    if (terms.length === 0) return []

    // Any word may match (OR); plainto_tsquery keeps user input out of tsquery syntax
    const tsQuery = sql`replace(plainto_tsquery('simple', ${terms.join(" ")})::text, '&', '|')::tsquery`
    const rank = sql`ts_rank(${chunks.tsv}, ${tsQuery})`

    return await this.db
      .select(chunkColumns)
      .from(chunks)
      .innerJoin(documents, eq(documents.id, chunks.documentId))
      .where(searchableWhere(scope, sql`${chunks.tsv} @@ ${tsQuery}`))
      .orderBy(desc(rank))
      .limit(limit)
  }
}
