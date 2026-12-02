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
} from "@/shared/components/ui/dropdown-menu"
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/shared/components/ui/sidebar"
import { Skeleton } from "@/shared/components/ui/skeleton"
import { DeleteConversationDialog } from "@/ui/ask/components/delete-conversation-dialog"
import { TConversationItem } from "@/ui/ask/data/types"
import { useConversationsQuery } from "@/ui/ask/hooks/use-conversations-query"

const SKELETON_WIDTHS = ["75%", "60%", "85%"]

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
          {/* Fixed widths: SidebarMenuSkeleton is random and breaks hydration */}
          {conversationsQuery.isPending &&
            SKELETON_WIDTHS.map((width) => (
              <SidebarMenuItem
                key={width}
                className="flex h-8 items-center px-2"
              >
                <Skeleton className="h-4" style={{ width }} />
              </SidebarMenuItem>
            ))}

          {conversationsQuery.isError && (
            <p className="px-3 text-xs text-sidebar-foreground/70">
              Could not load your chats.
            </p>
          )}

          {conversationsQuery.isSuccess && conversations.length === 0 && (
            <p className="px-3 text-xs text-sidebar-foreground/70">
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
