"use client"

import {
  CaretDownIcon,
  CaretUpDownIcon,
  CaretUpIcon,
} from "@phosphor-icons/react"
import {
  ColumnDef,
  createColumnHelper,
  createSortedRowModel,
  Header,
  RowData,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  SortingState,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import { useState } from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table"
import { cn } from "@/shared/lib/utils"

// One feature set for every data table in the app: client-side sorting
export const dataTableFeatures = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
  },
})

export type TDataTableFeatures = typeof dataTableFeatures

// Columns mix value types (string, number), so the value type is open
export type TDataTableColumn<TData extends RowData> = ColumnDef<
  TDataTableFeatures,
  TData,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  any
>

export const createDataTableColumns = <TData extends RowData>() =>
  createColumnHelper<TDataTableFeatures, TData>()

// Responsive and alignment hints, read by DataTable
export type TColumnClassNames = Record<string, string>

export interface IDataTableProps<TData extends RowData> {
  columns: TDataTableColumn<TData>[]
  data: TData[]
  getRowId: (row: TData) => string
  initialSorting?: SortingState
  // Per column id, applied to both the header and the cells
  columnClassNames?: TColumnClassNames
  emptyMessage?: string
  className?: string
}

export function DataTable<TData extends RowData>({
  columns,
  data,
  getRowId,
  initialSorting = [],
  columnClassNames = {},
  emptyMessage = "No results.",
  className,
}: IDataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting)
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data,
    getRowId,
    state: { sorting },
    onSortingChange: setSorting,
  })

  const rows = table.getRowModel().rows

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      <Table>
        <TableHeader className="bg-muted/50">
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id} className="hover:bg-transparent">
              {group.headers.map((header) => (
                <TableHead
                  key={header.id}
                  className={columnClassNames[header.column.id]}
                >
                  {!header.isPlaceholder && (
                    <table.FlexRender header={header} />
                  )}
                </TableHead>
              ))}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {rows.length === 0 && (
            <TableRow className="hover:bg-transparent">
              <TableCell
                colSpan={columns.length}
                className="h-24 text-center text-muted-foreground"
              >
                {emptyMessage}
              </TableCell>
            </TableRow>
          )}
          {rows.map((row) => (
            <TableRow key={row.id} className="h-14">
              {row.getAllCells().map((cell) => (
                <TableCell
                  key={cell.id}
                  className={columnClassNames[cell.column.id]}
                >
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export interface ISortHeaderProps<TData extends RowData> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- any column value type
  header: Header<TDataTableFeatures, TData, any>
  label: string
}

export interface ISortHeaderButtonProps {
  label: string
  direction: "asc" | "desc" | false
  onClick?: (e: React.MouseEvent) => void
}

// The sort button alone, for tables that sort outside TanStack Table
export function SortHeaderButton({
  label,
  direction,
  onClick,
}: ISortHeaderButtonProps) {
  return (
    <button
      type="button"
      className="-mx-1 inline-flex items-center gap-1 rounded px-1 uppercase hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      onClick={onClick}
    >
      {label}
      {direction === "asc" && <CaretUpIcon className="size-3.5" />}
      {direction === "desc" && <CaretDownIcon className="size-3.5" />}
      {!direction && <CaretUpDownIcon className="size-3.5 opacity-50" />}
    </button>
  )
}

// A clickable header with the sort direction
export function SortHeader<TData extends RowData>({
  header,
  label,
}: ISortHeaderProps<TData>) {
  return (
    <SortHeaderButton
      label={label}
      direction={header.column.getIsSorted()}
      onClick={header.column.getToggleSortingHandler()}
    />
  )
}
