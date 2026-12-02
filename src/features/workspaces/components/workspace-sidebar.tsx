"use client"

import {
  CaretUpDownIcon,
  ChatCircleTextIcon,
  CheckIcon,
  FolderSimpleIcon,
  PlusIcon,
  UsersIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { AppLogo } from "@/components/app-logo"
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
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { RecentChats } from "@/features/ask/components/recent-chats"
import { TWorkspaceOption } from "@/features/workspaces/data/types"

export interface IWorkspaceSidebarProps {
  workspaceId: string
  workspaces: TWorkspaceOption[]
}

export function WorkspaceSidebar({
  workspaceId,
  workspaces,
}: IWorkspaceSidebarProps) {
  const pathname = usePathname()

  const current = workspaces.find((w) => w.id === workspaceId)
  const navItems = [
    {
      href: `/w/${workspaceId}`,
      label: "All files",
      icon: FolderSimpleIcon,
    },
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
      <SidebarHeader className="gap-3 pt-3">
        <Link href={`/w/${workspaceId}`} className="px-2 py-1">
          <AppLogo inverted />
        </Link>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    size="lg"
                    className="rounded-xl bg-white/10 ring-1 ring-white/15 hover:bg-white/15 data-popup-open:bg-white/15"
                  />
                }
              >
                <div className="flex min-w-0 flex-1 flex-col text-left">
                  <span className="truncate font-medium">{current?.name}</span>
                  <span className="truncate text-xs text-sidebar-foreground/70">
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
                    className="h-9 data-active:font-semibold"
                    render={<Link href={item.href} />}
                  >
                    <item.icon
                      weight={isActive(item.href) ? "fill" : "regular"}
                    />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <RecentChats workspaceId={workspaceId} />
      </SidebarContent>
    </Sidebar>
  )
}
