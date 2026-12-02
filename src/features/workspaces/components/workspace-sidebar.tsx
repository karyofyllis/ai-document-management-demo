"use client"

import {
  CaretUpDownIcon,
  ChatCircleTextIcon,
  CheckIcon,
  FilesIcon,
  PlusIcon,
  SignOutIcon,
  UsersIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { RecentChats } from "@/features/ask/components/recent-chats"
import { useSignOut } from "@/features/auth/hooks/use-sign-out"
import { TWorkspaceOption } from "@/features/workspaces/data/types"

export interface IWorkspaceSidebarProps {
  workspaceId: string
  workspaces: TWorkspaceOption[]
  user: { name: string; email: string }
}

export function WorkspaceSidebar({
  workspaceId,
  workspaces,
  user,
}: IWorkspaceSidebarProps) {
  const pathname = usePathname()
  const { inProgress, handleSignOut } = useSignOut()

  const current = workspaces.find((w) => w.id === workspaceId)
  const navItems = [
    { href: `/w/${workspaceId}`, label: "Documents", icon: FilesIcon },
    { href: `/w/${workspaceId}/ask`, label: "Ask", icon: ChatCircleTextIcon },
    {
      href: `/w/${workspaceId}/settings/members`,
      label: "Members",
      icon: UsersIcon,
    },
  ]

  // Sections own their sub-pages: a saved chat under Ask, a folder under Documents
  const isActive = (href: string) => {
    if (href === `/w/${workspaceId}`) {
      return pathname === href || pathname.startsWith(`${href}/folders/`)
    }

    return pathname === href || pathname.startsWith(`${href}/`)
  }

  return (
    <Sidebar>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
                <div className="flex min-w-0 flex-1 flex-col text-left">
                  <span className="truncate font-medium">{current?.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {current?.roleLabel}
                  </span>
                </div>
                <CaretUpDownIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-56">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
                  {workspaces.map((w) => (
                    <DropdownMenuItem
                      key={w.id}
                      render={<Link href={w.href} />}
                    >
                      <span className="flex-1 truncate">{w.name}</span>
                      {w.id === workspaceId && <CheckIcon />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/onboarding" />}>
                  <PlusIcon />
                  New workspace
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    isActive={isActive(item.href)}
                    render={<Link href={item.href} />}
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <RecentChats workspaceId={workspaceId} />
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
                <div className="flex min-w-0 flex-1 flex-col text-left">
                  <span className="truncate font-medium">{user.name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </span>
                </div>
                <CaretUpDownIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent className="min-w-56">
                <DropdownMenuItem disabled={inProgress} onClick={handleSignOut}>
                  <SignOutIcon />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
