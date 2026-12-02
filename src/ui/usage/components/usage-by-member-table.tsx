"use client"

import { GearSixIcon } from "@phosphor-icons/react"
import {
  createDataTableColumns,
  DataTable,
  SortHeader,
} from "@/shared/components/data-table/data-table"
import { TUsageMemberRow } from "@/ui/usage/data/types"

const helper = createDataTableColumns<TUsageMemberRow>()

const columns = helper.columns([
  helper.accessor("name", {
    sortFn: "alphanumeric",
    header: ({ header }) => <SortHeader header={header} label="Member" />,
    cell: ({ row }) => <MemberCell member={row.original} />,
  }),
  helper.accessor("calls", {
    sortFn: "basic",
    header: ({ header }) => <SortHeader header={header} label="Calls" />,
    cell: ({ row }) => (
      <span className="tabular-nums">{row.original.calls}</span>
    ),
  }),
  helper.accessor("tokens", {
    sortFn: "basic",
    header: ({ header }) => <SortHeader header={header} label="Tokens" />,
    cell: ({ row }) => (
      <span className="tabular-nums">{row.original.tokensLabel}</span>
    ),
  }),
  helper.accessor("costUsd", {
    sortFn: "basic",
    header: ({ header }) => <SortHeader header={header} label="Cost" />,
    cell: ({ row }) => (
      <span className="font-medium tabular-nums">{row.original.costLabel}</span>
    ),
  }),
])

const COLUMN_CLASS_NAMES = {
  name: "w-full max-w-0 pl-4",
  calls: "hidden sm:table-cell",
  costUsd: "pr-4",
}

export interface IUsageByMemberTableProps {
  members: TUsageMemberRow[]
}

export function UsageByMemberTable({ members }: IUsageByMemberTableProps) {
  return (
    <DataTable
      columns={columns}
      data={members}
      getRowId={(m) => m.id}
      initialSorting={[{ id: "costUsd", desc: true }]}
      columnClassNames={COLUMN_CLASS_NAMES}
    />
  )
}

function MemberCell({ member }: { member: TUsageMemberRow }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {member.isSystem && (
        <GearSixIcon className="size-4 shrink-0 text-muted-foreground" />
      )}
      <div className="flex min-w-0 flex-col">
        <span className="truncate font-medium">{member.name}</span>
        {member.email && (
          <span className="truncate text-xs text-muted-foreground">
            {member.email}
          </span>
        )}
      </div>
    </div>
  )
}
