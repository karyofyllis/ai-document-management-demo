import { VaultIcon } from "@phosphor-icons/react/ssr"
import { cn } from "@/shared/lib/utils"

export interface IAppLogoProps {
  className?: string
  // White text and mark, for brand-colored surfaces
  inverted?: boolean
}

export function AppLogo({ className, inverted = false }: IAppLogoProps) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          inverted
            ? "bg-white text-primary"
            : "bg-primary text-primary-foreground"
        )}
      >
        <VaultIcon weight="fill" className="size-5" />
      </span>
      <span
        className={cn(
          "truncate text-lg font-semibold tracking-tight",
          inverted && "text-white"
        )}
      >
        DocVault
      </span>
    </span>
  )
}
