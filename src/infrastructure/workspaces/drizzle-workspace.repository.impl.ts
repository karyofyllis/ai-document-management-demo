import { and, asc, eq } from "drizzle-orm"
import { member, organization, user } from "@/db/schema"
import {
  IMember,
  isWorkspaceRole,
  TWorkspaceRole,
} from "@/domain/workspaces/entities/member.entity"
import {
  ICreateWorkspaceInput,
  IWorkspaceRepository,
} from "@/domain/workspaces/ports/workspace.repository"
import { TDb } from "@/infrastructure/db/client"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

const memberColumns = {
  id: member.id,
  workspaceId: member.organizationId,
  userId: member.userId,
  name: user.name,
  email: user.email,
  role: member.role,
  createdAt: member.createdAt,
}

// Unknown roles in the table fall back to the least privileged one
const toRole = (role: string): TWorkspaceRole =>
  isWorkspaceRole(role) ? role : "viewer"

const toMember = (row: Omit<IMember, "role"> & { role: string }): IMember => ({
  ...row,
  role: toRole(row.role),
})

@injectable()
export class DrizzleWorkspaceRepository implements IWorkspaceRepository {
  constructor(@inject(INFRA_TOKENS.Db) private readonly db: TDb) {}

  async create(input: ICreateWorkspaceInput) {
    const now = new Date()

    return await this.db.transaction(async (tx) => {
      const [workspace] = await tx
        .insert(organization)
        .values({
          id: crypto.randomUUID(),
          name: input.name,
          slug: input.slug,
          createdAt: now,
        })
        .returning()

      await tx.insert(member).values({
        id: crypto.randomUUID(),
        organizationId: workspace.id,
        userId: input.ownerId,
        role: "owner",
        createdAt: now,
      })

      return {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        createdAt: workspace.createdAt,
      }
    })
  }

  async findMember(workspaceId: string, userId: string) {
    const [row] = await this.db
      .select(memberColumns)
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(
        and(eq(member.organizationId, workspaceId), eq(member.userId, userId))
      )
      .limit(1)

    return row ? toMember(row) : null
  }

  async findMemberByEmail(workspaceId: string, email: string) {
    const [row] = await this.db
      .select(memberColumns)
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(and(eq(member.organizationId, workspaceId), eq(user.email, email)))
      .limit(1)

    return row ? toMember(row) : null
  }

  async listMembers(workspaceId: string) {
    const rows = await this.db
      .select(memberColumns)
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(eq(member.organizationId, workspaceId))
      .orderBy(asc(member.createdAt))

    return rows.map(toMember)
  }

  async listForUser(userId: string) {
    const rows = await this.db
      .select({
        id: organization.id,
        name: organization.name,
        slug: organization.slug,
        createdAt: organization.createdAt,
        role: member.role,
      })
      .from(member)
      .innerJoin(organization, eq(organization.id, member.organizationId))
      .where(eq(member.userId, userId))
      .orderBy(asc(organization.name))

    return rows.map((r) => ({ ...r, role: toRole(r.role) }))
  }
}
