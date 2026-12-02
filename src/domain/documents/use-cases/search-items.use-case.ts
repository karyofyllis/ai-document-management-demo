import { IActor } from "@/domain/shared/actor"
import { IReadableDocument } from "@/domain/documents/entities/document-access.entity"
import { IVisibleFolder } from "@/domain/documents/entities/folder.entity"
import { FolderAccess } from "@/domain/documents/lib/folder-access"
import { IDocumentRepository } from "@/domain/documents/ports/document.repository"
import { AllowedDocuments } from "@/domain/documents/use-cases/allowed-documents.use-case"
import { inject, injectable } from "@/domain/shared/di"
import { TOKENS } from "@/domain/shared/tokens"

const FOLDER_LIMIT = 8
const DOCUMENT_LIMIT = 20

export interface ISearchResults {
  folders: IVisibleFolder[]
  documents: IReadableDocument[]
  // Every folder the reader sees, to show where each result lives
  tree: IVisibleFolder[]
}

const normalize = (text: string) => text.normalize("NFKC").toLocaleLowerCase()

export interface ISearchItemsCommand {
  actor: IActor
  workspaceId: string
  query: string
}

// Names only, across the whole workspace; content search is Ask's job
@injectable()
export class SearchItems {
  constructor(
    @inject(AllowedDocuments)
    private readonly allowedDocuments: AllowedDocuments,
    @inject(FolderAccess) private readonly folderAccess: FolderAccess,
    @inject(TOKENS.DocumentRepository)
    private readonly repo: IDocumentRepository
  ) {}

  async execute({
    actor,
    workspaceId,
    query,
  }: ISearchItemsCommand): Promise<ISearchResults> {
    const scope = await this.allowedDocuments.execute({
      actor,
      workspaceId,
      minRole: "viewer",
    })
    const term = normalize(query.trim())
    if (!term) return { folders: [], documents: [], tree: [] }

    const [tree, documents] = await Promise.all([
      this.folderAccess.listVisible(scope),
      this.repo.searchReadable(scope, term, DOCUMENT_LIMIT),
    ])

    const folders = tree
      .filter((f) => normalize(f.name).includes(term))
      .slice(0, FOLDER_LIMIT)

    return {
      folders,
      documents,
      tree,
    }
  }
}
