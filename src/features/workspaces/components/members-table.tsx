import { Avatar, AvatarFallback } from "@/components/ui/avatar"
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
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-full pl-4">Member</TableHead>
            <TableHead>Role</TableHead>
            <TableHead className="hidden pr-4 text-right sm:table-cell">
              Joined
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((m) => (
            <TableRow key={m.id} className="h-14">
              <TableCell className="max-w-0 pl-4">
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarFallback className="bg-accent text-xs font-medium text-accent-foreground">
                      {m.initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">
                      {m.name}
                      {m.isMe && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          You
                        </span>
                      )}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {m.email}
                    </span>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <Badge variant={m.roleVariant}>{m.roleLabel}</Badge>
              </TableCell>
              <TableCell className="hidden pr-4 text-right whitespace-nowrap text-muted-foreground sm:table-cell">
                {m.joinedLabel}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}
