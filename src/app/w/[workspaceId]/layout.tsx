import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { container } from "@/core/container"
import { requirePageMember } from "@/core/session"
import { WorkspaceSidebar } from "@/features/workspaces/components/workspace-sidebar"
import { WorkspacePresenter } from "@/features/workspaces/lib/workspace.presenter"

export default async function WorkspaceLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode
  params: Promise<{ workspaceId: string }>
}>) {
  const { workspaceId } = await params
  const { actor } = await requirePageMember(workspaceId, "viewer")
  const workspaces = await container.listMyWorkspaces.execute(actor)

  const workspaceOptions = workspaces.map(WorkspacePresenter.toWorkspaceOption)

  return (
    <SidebarProvider>
      <WorkspaceSidebar
        workspaceId={workspaceId}
        workspaces={workspaceOptions}
        user={{ name: actor.name, email: actor.email }}
      />
      <SidebarInset>
        <header className="flex h-12 items-center border-b px-4">
          <SidebarTrigger />
        </header>
        <div className="flex-1 p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
