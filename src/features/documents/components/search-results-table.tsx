"use client"

import { FolderSimpleIcon } from "@phosphor-icons/react"
import Link from "next/link"
import {
  createDataTableColumns,
  DataTable,
  SortHeader,
} from "@/components/data-table/data-table"
import { FileIcon } from "@/features/documents/components/file-icon"
import { TSearchResult } from "@/features/documents/data/types"

const helper = createDataTableColumns<TSearchResult>()

const columns = helper.columns([
  helper.accessor("name", {
    sortFn: "alphanumeric",
    header: ({ header }) => <SortHeader header={header} label="Name" />,
    cell: ({ row }) => <NameCell result={row.original} />,
  }),
  helper.accessor("locationLabel", {
    sortFn: "alphanumeric",
    header: ({ header }) => <SortHeader header={header} label="Location" />,
    cell: ({ row }) => (
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <FolderSimpleIcon className="size-4 shrink-0" />
        <span className="truncate">{row.original.locationLabel}</span>
      </span>
    ),
  }),
  helper.accessor("uploadedAt", {
    sortFn: "basic",
    sortUndefined: "last",
    header: ({ header }) => <SortHeader header={header} label="Uploaded" />,
    cell: ({ row }) => (
      <span className="text-muted-foreground">{row.original.metaLabel}</span>
    ),
  }),
  helper.accessor("sizeBytes", {
    sortFn: "basic",
    sortUndefined: "last",
    header: ({ header }) => <SortHeader header={header} label="Size" />,
    cell: ({ row }) => (
      <span className="text-muted-foreground tabular-nums">
        {row.original.sizeLabel ?? "—"}
      </span>
    ),
  }),
])

const COLUMN_CLASS_NAMES = {
  name: "w-full max-w-0 pl-4",
  locationLabel: "hidden max-w-64 md:table-cell",
  uploadedAt: "hidden lg:table-cell",
  sizeBytes: "hidden pr-4 sm:table-cell",
}

export interface ISearchResultsTableProps {
  results: TSearchResult[]
}

export function SearchResultsTable({ results }: ISearchResultsTableProps) {
  return (
    <DataTable
      columns={columns}
      data={results}
      getRowId={(r) => `${r.kind}:${r.id}`}
      columnClassNames={COLUMN_CLASS_NAMES}
      emptyMessage="No files or folders match."
    />
  )
}

function NameCell({ result }: { result: TSearchResult }) {
  return (
    <Link
      href={result.href}
      className="flex min-w-0 items-center gap-3 font-medium hover:text-primary"
    >
      <FileIcon kind={result.fileKind} className="size-6" />
      <span className="truncate">{result.name}</span>
    </Link>
  )
}
