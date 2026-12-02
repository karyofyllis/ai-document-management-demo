"use client"

import {
  FileTextIcon,
  FolderSimpleUserIcon,
  InfoIcon,
  LockSimpleIcon,
  PlusIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react"
import { Button } from "@/shared/components/ui/button"
import { Separator } from "@/shared/components/ui/separator"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/components/ui/tabs"
import { TFolderItem, TItemActions } from "@/ui/documents/data/types"

export interface IFolderPanelProps {
  // null = workspace root
  folder: TFolderItem | null
  summaryLabel: string
  actions: TItemActions
}

// The right panel when nothing is selected: the open folder itself
export function FolderPanel({
  folder,
  summaryLabel,
  actions,
}: IFolderPanelProps) {
  if (!folder) {
    return (
      <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
        <div className="relative">
          <FileTextIcon
            weight="duotone"
            className="size-20 text-primary/70"
            aria-hidden
          />
          <InfoIcon
            weight="fill"
            className="absolute -right-1 -bottom-1 size-8 rounded-full bg-card text-primary"
            aria-hidden
          />
        </div>
        <p className="text-sm text-muted-foreground">
          Select a file or folder to view details.
        </p>
      </div>
    )
  }

  const handleShare = () => {
    actions.onShare({ kind: "folder", id: folder.id, title: folder.name })
  }

  return (
    <Tabs defaultValue="sharing" className="gap-0">
      <TabsList variant="line" className="w-full justify-start border-b px-4">
        <TabsTrigger value="sharing" className="flex-none px-3">
          Sharing
        </TabsTrigger>
        <TabsTrigger value="details" className="flex-none px-3">
          Details
        </TabsTrigger>
      </TabsList>

      <TabsContent value="sharing" className="flex flex-col gap-5 p-5">
        <div className="flex flex-col items-center gap-3 pt-4 text-center">
          <FolderSimpleUserIcon
            weight="duotone"
            className="size-20 text-primary/70"
            aria-hidden
          />
          <p className="max-w-56 text-sm text-muted-foreground">
            {folder.isRestricted
              ? "Only the people you add can open this folder."
              : "Everyone in the workspace can open this folder."}
          </p>
          {folder.canManage && (
            <Button variant="outline" onClick={handleShare}>
              Invite people
              <PlusIcon weight="bold" />
            </Button>
          )}
        </div>

        <Separator />

        <div className="flex items-center gap-3 text-sm">
          {folder.isRestricted && (
            <LockSimpleIcon className="size-4 text-muted-foreground" />
          )}
          {!folder.isRestricted && (
            <UsersThreeIcon className="size-4 text-muted-foreground" />
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            <span>{folder.isRestricted ? "Restricted" : "Workspace"}</span>
            {folder.sharingSourceLabel && (
              <span className="text-xs text-muted-foreground">
                {folder.sharingSourceLabel}
              </span>
            )}
          </div>
          {folder.canManage && (
            <Button variant="outline" size="sm" onClick={handleShare}>
              Manage
            </Button>
          )}
        </div>
      </TabsContent>

      <TabsContent value="details" className="flex flex-col gap-3 p-5 text-sm">
        <DetailRow label="Name" value={folder.name} />
        <DetailRow label="Contents" value={summaryLabel} />
        <DetailRow
          label="Access"
          value={folder.canRead ? "Full folder" : "Only items shared with you"}
        />
      </TabsContent>
    </Tabs>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[6rem_1fr] items-start gap-2">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words">{value}</span>
    </div>
  )
}
