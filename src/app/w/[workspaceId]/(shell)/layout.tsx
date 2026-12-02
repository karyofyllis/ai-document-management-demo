import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { container } from "@/core/container"
import { requirePageMember } from "@/core/session"
import { AppTopBar } from "@/features/workspaces/components/app-top-bar"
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
      />
      <SidebarInset>
        <AppTopBar
          workspaceId={workspaceId}
          user={{ name: actor.name, email: actor.email }}
        />
        <div className="mx-auto w-full max-w-screen-2xl flex-1 p-4 md:p-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
