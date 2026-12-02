"use client"

import { Avatar, AvatarFallback } from "@/shared/components/ui/avatar"
import { Badge } from "@/shared/components/ui/badge"
import {
  createDataTableColumns,
  DataTable,
  SortHeader,
} from "@/shared/components/data-table/data-table"
import { TMemberRow } from "@/ui/workspaces/data/types"

const helper = createDataTableColumns<TMemberRow>()

const columns = helper.columns([
  helper.accessor("name", {
    sortFn: "alphanumeric",
    header: ({ header }) => <SortHeader header={header} label="Member" />,
    cell: ({ row }) => <MemberCell member={row.original} />,
  }),
  helper.accessor("roleRank", {
    sortFn: "basic",
    header: ({ header }) => <SortHeader header={header} label="Role" />,
    cell: ({ row }) => (
      <Badge variant={row.original.roleVariant}>{row.original.roleLabel}</Badge>
    ),
  }),
  helper.accessor("joinedAt", {
    sortFn: "basic",
    header: ({ header }) => <SortHeader header={header} label="Joined" />,
    cell: ({ row }) => (
      <span className="text-muted-foreground">{row.original.joinedLabel}</span>
    ),
  }),
])

const COLUMN_CLASS_NAMES = {
  name: "w-full max-w-0 pl-4",
  joinedAt: "hidden pr-4 sm:table-cell",
}

export interface IMembersTableProps {
  members: TMemberRow[]
}

export function MembersTable({ members }: IMembersTableProps) {
  return (
    <DataTable
      columns={columns}
      data={members}
      getRowId={(m) => m.id}
      initialSorting={[{ id: "roleRank", desc: false }]}
      columnClassNames={COLUMN_CLASS_NAMES}
    />
  )
}

function MemberCell({ member }: { member: TMemberRow }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar>
        <AvatarFallback className="bg-accent text-xs font-medium text-accent-foreground">
          {member.initials}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-medium">
          {member.name}
          {member.isMe && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              You
            </span>
          )}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {member.email}
        </span>
      </div>
    </div>
  )
}
