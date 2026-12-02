import { CircleNotchIcon } from "@phosphor-icons/react"
import { Badge } from "@/shared/components/ui/badge"
import { TDocumentRow } from "@/ui/documents/data/types"

export interface IStatusBadgeProps {
  document: TDocumentRow
}

// Nothing for ready documents: only processing and failures stand out
export function StatusBadge({ document }: IStatusBadgeProps) {
  if (document.isProcessing) {
    return (
      <Badge variant="secondary" className="w-fit shrink-0">
        <CircleNotchIcon className="animate-spin" />
        {document.statusLabel}
      </Badge>
    )
  }

  if (document.status === "failed") {
    return (
      <Badge variant="destructive" className="w-fit shrink-0">
        {document.statusLabel}
      </Badge>
    )
  }

  return null
}
