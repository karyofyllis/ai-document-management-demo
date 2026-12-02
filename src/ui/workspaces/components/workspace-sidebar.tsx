"use client"

import {
  CaretUpDownIcon,
  ChartBarIcon,
  ChatCircleTextIcon,
  CheckIcon,
  FolderSimpleIcon,
  PlusIcon,
  UsersIcon,
} from "@phosphor-icons/react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { AppLogo } from "@/shared/components/app-logo"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu"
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
  SidebarSeparator,
  SidebarTrigger,
} from "@/shared/components/ui/sidebar"
import { RecentChats } from "@/ui/ask/components/recent-chats"
import { TWorkspaceOption } from "@/ui/workspaces/data/types"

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
    ...(current?.canViewUsage
      ? [
          {
            href: `/w/${workspaceId}/settings/usage`,
            label: "Usage",
            icon: ChartBarIcon,
          },
        ]
      : []),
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
      <SidebarHeader className="flex-row items-center justify-between gap-2 px-4 pt-4 pb-3">
        <Link href={`/w/${workspaceId}`} className="min-w-0">
          <AppLogo inverted />
        </Link>
        <SidebarTrigger
          className="rounded-full text-sidebar-foreground hover:bg-white/15 hover:text-sidebar-foreground"
          aria-label="Collapse sidebar"
        />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup className="px-3">
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    isActive={isActive(item.href)}
                    className="h-10 text-[0.9375rem] data-active:font-semibold"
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

        <SidebarSeparator className="mx-4 bg-white/15" />
        <RecentChats workspaceId={workspaceId} />
      </SidebarContent>

      <SidebarFooter className="p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton
                    size="lg"
                    className="rounded-2xl bg-white/10 ring-1 ring-white/15 hover:bg-white/15 data-popup-open:bg-white/15"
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
              <DropdownMenuContent side="top" className="min-w-56">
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
      </SidebarFooter>
    </Sidebar>
  )
}
