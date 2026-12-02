"use client"

import { Badge } from "@/shared/components/ui/badge"
import {
  createDataTableColumns,
  DataTable,
  SortHeader,
} from "@/shared/components/data-table/data-table"
import { TUsageModelRow } from "@/ui/usage/data/types"

const helper = createDataTableColumns<TUsageModelRow>()

const columns = helper.columns([
  helper.accessor("model", {
    sortFn: "alphanumeric",
    header: ({ header }) => <SortHeader header={header} label="Model" />,
    cell: ({ row }) => (
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate font-medium">{row.original.model}</span>
        <Badge variant="outline">{row.original.kindLabel}</Badge>
      </div>
    ),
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
  model: "w-full max-w-0 pl-4",
  calls: "hidden sm:table-cell",
  costUsd: "pr-4",
}

export interface IUsageByModelTableProps {
  models: TUsageModelRow[]
}

export function UsageByModelTable({ models }: IUsageByModelTableProps) {
  return (
    <DataTable
      columns={columns}
      data={models}
      getRowId={(m) => m.id}
      initialSorting={[{ id: "costUsd", desc: true }]}
      columnClassNames={COLUMN_CLASS_NAMES}
    />
  )
}
