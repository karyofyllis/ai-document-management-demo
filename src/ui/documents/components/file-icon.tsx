import {
  FileDocIcon,
  FileIcon as FileGenericIcon,
  FileImageIcon,
  FilePdfIcon,
  FileTextIcon,
  FolderSimpleIcon,
  Icon,
} from "@phosphor-icons/react"
import { TFileKind } from "@/ui/documents/data/types"
import { cn } from "@/shared/lib/utils"

const KIND_ICONS: Record<TFileKind, Icon> = {
  pdf: FilePdfIcon,
  doc: FileDocIcon,
  image: FileImageIcon,
  text: FileTextIcon,
  other: FileGenericIcon,
}

const KIND_COLORS: Record<TFileKind, string> = {
  pdf: "text-file-pdf",
  doc: "text-file-doc",
  image: "text-file-image",
  text: "text-file-text",
  other: "text-file-text",
}

export interface IFileIconProps {
  // "folder" or a document's kind
  kind: TFileKind | "folder"
  className?: string
}

export function FileIcon({ kind, className }: IFileIconProps) {
  if (kind === "folder") {
    return (
      <FolderSimpleIcon
        weight="fill"
        aria-hidden
        className={cn("size-5 shrink-0 text-folder", className)}
      />
    )
  }

  const KindIcon = KIND_ICONS[kind]

  return (
    <KindIcon
      weight="duotone"
      aria-hidden
      className={cn("size-5 shrink-0", KIND_COLORS[kind], className)}
    />
  )
}
