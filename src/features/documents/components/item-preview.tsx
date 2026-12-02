import { FileIcon } from "@/features/documents/components/file-icon"
import { TBrowserItem } from "@/features/documents/data/types"
import { cn } from "@/lib/utils"

type TPreviewVariant = "row" | "tile" | "panel"

const ICON_SIZES: Record<TPreviewVariant, string> = {
  row: "size-7",
  tile: "size-16",
  panel: "size-20",
}

export interface IItemPreviewProps {
  item: TBrowserItem
  variant: TPreviewVariant
  className?: string
}

// The file's thumbnail when the worker made one, else its type icon
export function ItemPreview({ item, variant, className }: IItemPreviewProps) {
  const thumbnailUrl =
    item.kind === "document" ? item.document.thumbnailUrl : null
  const kind = item.kind === "folder" ? "folder" : item.document.fileKind

  if (variant === "row") {
    if (thumbnailUrl) {
      return (
        // eslint-disable-next-line @next/next/no-img-element -- private, same-origin thumbnail
        <img
          src={thumbnailUrl}
          alt=""
          loading="lazy"
          className={cn(
            "size-9 shrink-0 rounded-md border bg-white object-cover object-top",
            className
          )}
        />
      )
    }

    return (
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center",
          className
        )}
      >
        <FileIcon kind={kind} className={ICON_SIZES.row} />
      </span>
    )
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center overflow-hidden",
        thumbnailUrl ? "bg-white" : "bg-muted/40",
        className
      )}
    >
      {thumbnailUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- private, same-origin thumbnail
        <img
          src={thumbnailUrl}
          alt=""
          loading="lazy"
          className="size-full object-cover object-top"
        />
      )}
      {!thumbnailUrl && (
        <FileIcon kind={kind} className={ICON_SIZES[variant]} />
      )}
    </div>
  )
}
