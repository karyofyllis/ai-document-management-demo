"use client"

import { DotsThreeIcon, NotePencilIcon, TrashIcon } from "@phosphor-icons/react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
} from "@/components/ui/sidebar"
import { DeleteConversationDialog } from "@/features/ask/components/delete-conversation-dialog"
import { TConversationItem } from "@/features/ask/data/types"
import { useConversationsQuery } from "@/features/ask/hooks/use-conversations-query"

export interface IRecentChatsProps {
  workspaceId: string
}

export function RecentChats({ workspaceId }: IRecentChatsProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [deleting, setDeleting] = useState<TConversationItem | null>(null)
  const conversationsQuery = useConversationsQuery(workspaceId)

  const newChatHref = `/w/${workspaceId}/ask`
  const conversations = conversationsQuery.data ?? []

  const handleDeleted = (conversation: TConversationItem) => {
    if (pathname === conversation.href) router.push(newChatHref)
  }

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Recent chats</SidebarGroupLabel>
      <SidebarGroupAction title="New chat" render={<Link href={newChatHref} />}>
        <NotePencilIcon />
        <span className="sr-only">New chat</span>
      </SidebarGroupAction>

      <SidebarGroupContent>
        <SidebarMenu>
          {conversationsQuery.isPending &&
            [0, 1, 2].map((n) => (
              <SidebarMenuItem key={n}>
                <SidebarMenuSkeleton />
              </SidebarMenuItem>
            ))}

          {conversationsQuery.isError && (
            <p className="px-2 text-xs text-muted-foreground">
              Could not load your chats.
            </p>
          )}

          {conversationsQuery.isSuccess && conversations.length === 0 && (
            <p className="px-2 text-xs text-muted-foreground">
              Your questions will show up here.
            </p>
          )}

          {conversations.map((c) => (
            <SidebarMenuItem key={c.id}>
              <SidebarMenuButton
                isActive={pathname === c.href}
                render={<Link href={c.href} />}
              >
                <span className="truncate">{c.title}</span>
              </SidebarMenuButton>
              <DropdownMenu>
                <DropdownMenuTrigger render={<SidebarMenuAction showOnHover />}>
                  <DotsThreeIcon />
                  <span className="sr-only">Chat actions</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="right" align="start">
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => setDeleting(c)}
                  >
                    <TrashIcon />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>

      <DeleteConversationDialog
        workspaceId={workspaceId}
        conversation={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={handleDeleted}
      />
    </SidebarGroup>
  )
}
