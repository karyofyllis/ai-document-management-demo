import { and, asc, desc, eq, sql } from "drizzle-orm"
import { conversations, conversationTurns } from "@/db/schema"
import {
  IConversationRepository,
  ICreateConversationInput,
  IFinishTurnInput,
  IStartTurnInput,
} from "@/domain/ask/ports/conversation.repository"
import { TDb } from "@/infrastructure/db/client"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

const conversationColumns = {
  id: conversations.id,
  workspaceId: conversations.workspaceId,
  userId: conversations.userId,
  title: conversations.title,
  createdAt: conversations.createdAt,
  updatedAt: conversations.updatedAt,
}

const ownedWhere = (workspaceId: string, userId: string, id: string) =>
  and(
    eq(conversations.workspaceId, workspaceId),
    eq(conversations.userId, userId),
    eq(conversations.id, id)
  )

@injectable()
export class DrizzleConversationRepository implements IConversationRepository {
  constructor(@inject(INFRA_TOKENS.Db) private readonly db: TDb) {}

  async findById(id: string) {
    const [row] = await this.db
      .select(conversationColumns)
      .from(conversations)
      .where(eq(conversations.id, id))
      .limit(1)

    return row ?? null
  }

  async findOwned(workspaceId: string, userId: string, id: string) {
    const [row] = await this.db
      .select(conversationColumns)
      .from(conversations)
      .where(ownedWhere(workspaceId, userId, id))
      .limit(1)

    return row ?? null
  }

  // Two first questions racing on a new id: the loser reads the winner's row
  async create(input: ICreateConversationInput) {
    await this.db.insert(conversations).values(input).onConflictDoNothing()

    const created = await this.findOwned(
      input.workspaceId,
      input.userId,
      input.id
    )
    if (!created) throw new Error("Conversation id already taken")

    return created
  }

  async listOwned(workspaceId: string, userId: string, limit: number) {
    return await this.db
      .select(conversationColumns)
      .from(conversations)
      .where(
        and(
          eq(conversations.workspaceId, workspaceId),
          eq(conversations.userId, userId)
        )
      )
      .orderBy(desc(conversations.updatedAt))
      .limit(limit)
  }

  async startTurn(input: IStartTurnInput) {
    return await this.db.transaction(async (tx) => {
      const [turn] = await tx
        .insert(conversationTurns)
        .values({ ...input, status: "answering" })
        .onConflictDoUpdate({
          target: [
            conversationTurns.conversationId,
            conversationTurns.clientMessageId,
          ],
          set: {
            question: input.question,
            answer: "",
            citations: sql`'[]'::jsonb`,
            status: "answering",
            updatedAt: new Date(),
          },
        })
        .returning({ id: conversationTurns.id })

      await tx
        .update(conversations)
        .set({ updatedAt: new Date() })
        .where(
          and(
            eq(conversations.workspaceId, input.workspaceId),
            eq(conversations.id, input.conversationId)
          )
        )

      return turn.id
    })
  }

  async finishTurn(
    workspaceId: string,
    turnId: string,
    input: IFinishTurnInput
  ) {
    await this.db
      .update(conversationTurns)
      .set(input)
      .where(
        and(
          eq(conversationTurns.workspaceId, workspaceId),
          eq(conversationTurns.id, turnId)
        )
      )
  }

  async findTurns(workspaceId: string, conversationId: string) {
    return await this.db
      .select({
        id: conversationTurns.id,
        conversationId: conversationTurns.conversationId,
        clientMessageId: conversationTurns.clientMessageId,
        question: conversationTurns.question,
        answer: conversationTurns.answer,
        citations: conversationTurns.citations,
        status: conversationTurns.status,
        createdAt: conversationTurns.createdAt,
      })
      .from(conversationTurns)
      .where(
        and(
          eq(conversationTurns.workspaceId, workspaceId),
          eq(conversationTurns.conversationId, conversationId)
        )
      )
      .orderBy(asc(conversationTurns.createdAt), asc(conversationTurns.id))
  }

  async deleteOwned(workspaceId: string, userId: string, id: string) {
    const deleted = await this.db
      .delete(conversations)
      .where(ownedWhere(workspaceId, userId, id))
      .returning({ id: conversations.id })

    return deleted.length > 0
  }
}
