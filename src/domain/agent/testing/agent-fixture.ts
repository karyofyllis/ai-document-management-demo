import { AgentToolbox } from "@/domain/agent/lib/agent-toolbox"
import { FakeAgentActionRepository } from "@/domain/agent/testing/fakes"
import { ProposeAction } from "@/domain/agent/use-cases/propose-action.use-case"
import { ResolveAction } from "@/domain/agent/use-cases/resolve-action.use-case"
import { FakeRetriever } from "@/domain/ask/testing/fakes"
import { SearchSources } from "@/domain/ask/lib/search-sources"
import { makeAclFixture } from "@/domain/documents/testing/acl-fixture"
import {
  FakeEmbeddingGateway,
  FakeLlmUsageRepository,
} from "@/domain/documents/testing/fakes"
import { CreateFolder } from "@/domain/documents/use-cases/create-folder.use-case"
import { GetDocument } from "@/domain/documents/use-cases/get-document.use-case"
import { ListDocuments } from "@/domain/documents/use-cases/list-documents.use-case"
import { ListFolders } from "@/domain/documents/use-cases/list-folders.use-case"
import { MoveDocument } from "@/domain/documents/use-cases/move-document.use-case"
import { MoveFolder } from "@/domain/documents/use-cases/move-folder.use-case"
import { RenameDocument } from "@/domain/documents/use-cases/rename-document.use-case"
import { RenameFolder } from "@/domain/documents/use-cases/rename-folder.use-case"
import { FakeLogger } from "@/domain/shared/testing/fakes"
import { makeActor } from "@/domain/workspaces/testing/fakes"

// The ACL fixture plus the agent use cases wired to fakes
export const makeAgentFixture = async () => {
  const fixture = await makeAclFixture()
  const { allowedDocuments, folderAccess, folderRepo, repo } = fixture
  const actionRepo = new FakeAgentActionRepository()
  const logger = new FakeLogger()
  const retriever = new FakeRetriever(repo)

  const createFolder = new CreateFolder(
    allowedDocuments,
    folderAccess,
    folderRepo
  )
  const moveFolder = new MoveFolder(allowedDocuments, folderAccess, folderRepo)
  const listFolders = new ListFolders(allowedDocuments, folderAccess)
  const proposeAction = new ProposeAction(
    allowedDocuments,
    folderAccess,
    repo,
    actionRepo
  )
  const resolveAction = new ResolveAction(
    allowedDocuments,
    actionRepo,
    logger,
    createFolder,
    new RenameFolder(allowedDocuments, folderAccess, folderRepo),
    new RenameDocument(allowedDocuments, repo),
    moveFolder,
    new MoveDocument(allowedDocuments, folderAccess, repo)
  )
  const toolbox = new AgentToolbox(
    new SearchSources(
      new FakeEmbeddingGateway(),
      retriever,
      new FakeLlmUsageRepository(),
      logger
    ),
    listFolders,
    new ListDocuments(allowedDocuments, folderAccess, repo),
    new GetDocument(allowedDocuments, repo),
    proposeAction
  )

  const folder = async (
    userId: string,
    name: string,
    parentId: string | null = null
  ) =>
    await createFolder.execute({
      actor: makeActor(userId),
      workspaceId: "ws-1",
      request: { name, parentId },
    })

  return {
    ...fixture,
    actionRepo,
    logger,
    retriever,
    createFolder,
    moveFolder,
    listFolders,
    proposeAction,
    resolveAction,
    toolbox,
    folder,
  }
}
