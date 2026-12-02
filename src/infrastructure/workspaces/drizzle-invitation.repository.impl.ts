import { and, eq, gt } from "drizzle-orm"
import { invitation, member, organization } from "@/db/schema"
import { AppError } from "@/domain/shared/app-error"
import {
  IInvitation,
  TInvitationStatus,
} from "@/domain/workspaces/entities/invitation.entity"
import {
  INVITABLE_ROLES,
  TInvitableRole,
} from "@/domain/workspaces/entities/member.entity"
import {
  ICreateInvitationInput,
  IInvitationRepository,
} from "@/domain/workspaces/ports/invitation.repository"
import { TDb } from "@/infrastructure/db/client"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

const toInvitableRole = (role: string | null): TInvitableRole =>
  (INVITABLE_ROLES as readonly (string | null)[]).includes(role)
    ? (role as TInvitableRole)
    : "viewer"

@injectable()
export class DrizzleInvitationRepository implements IInvitationRepository {
  constructor(@inject(INFRA_TOKENS.Db) private readonly db: TDb) {}

  async create(input: ICreateInvitationInput) {
    const id = crypto.randomUUID()

    await this.db.insert(invitation).values({
      id,
      organizationId: input.workspaceId,
      email: input.email,
      role: input.role,
      status: "pending",
      inviterId: input.inviterId,
      expiresAt: input.expiresAt,
    })

    const created = await this.findById(id)
    if (!created) throw new AppError("INTERNAL", 500, "Invitation not saved")

    return created
  }

  async findById(id: string): Promise<IInvitation | null> {
    const [row] = await this.db
      .select({
        id: invitation.id,
        workspaceId: invitation.organizationId,
        workspaceName: organization.name,
        email: invitation.email,
        role: invitation.role,
        status: invitation.status,
        inviterId: invitation.inviterId,
        expiresAt: invitation.expiresAt,
        createdAt: invitation.createdAt,
      })
      .from(invitation)
      .innerJoin(organization, eq(organization.id, invitation.organizationId))
      .where(eq(invitation.id, id))
      .limit(1)

    if (!row) return null

    return {
      ...row,
      role: toInvitableRole(row.role),
      status: row.status as TInvitationStatus,
    }
  }

  async accept(target: IInvitation, userId: string) {
    await this.db.transaction(async (tx) => {
      // Guard on status so two concurrent accepts add the member once
      const updated = await tx
        .update(invitation)
        .set({ status: "accepted" })
        .where(
          and(
            eq(invitation.id, target.id),
            eq(invitation.status, "pending"),
            // It may have expired since it was read
            gt(invitation.expiresAt, new Date())
          )
        )
        .returning({ id: invitation.id })

      if (updated.length === 0) {
        throw new AppError("NOT_FOUND", 404, "Invitation not found")
      }

      const [existing] = await tx
        .select({ id: member.id })
        .from(member)
        .where(
          and(
            eq(member.organizationId, target.workspaceId),
            eq(member.userId, userId)
          )
        )
        .limit(1)

      if (existing) return

      await tx.insert(member).values({
        id: crypto.randomUUID(),
        organizationId: target.workspaceId,
        userId,
        role: target.role,
        createdAt: new Date(),
      })
    })
  }
}
