import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { TMemberRow } from "@/features/workspaces/data/types"

export interface IMembersTableProps {
  members: TMemberRow[]
}

export function MembersTable({ members }: IMembersTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Role</TableHead>
          <TableHead className="text-right">Joined</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((m) => (
          <TableRow key={m.id}>
            <TableCell className="font-medium">
              {m.name}
              {m.isMe && (
                <span className="ml-2 text-xs text-muted-foreground">
                  (you)
                </span>
              )}
            </TableCell>
            <TableCell>{m.email}</TableCell>
            <TableCell>
              <Badge variant={m.roleVariant}>{m.roleLabel}</Badge>
            </TableCell>
            <TableCell className="text-right text-muted-foreground">
              {m.joinedLabel}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
