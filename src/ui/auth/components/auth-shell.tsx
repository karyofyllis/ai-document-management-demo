import {
  FolderSimpleLockIcon,
  MagnifyingGlassIcon,
  SparkleIcon,
  VaultIcon,
} from "@phosphor-icons/react/ssr"
import { AppLogo } from "@/shared/components/app-logo"

const POINTS = [
  {
    icon: FolderSimpleLockIcon,
    title: "Folders with access that follows",
    text: "Share a folder once; everything inside follows.",
  },
  {
    icon: MagnifyingGlassIcon,
    title: "Find any file in seconds",
    text: "Search names across the workspace, with previews.",
  },
  {
    icon: SparkleIcon,
    title: "Ask, and see the sources",
    text: "Answers come only from documents you can open.",
  },
]

export interface IAuthShellProps {
  children: React.ReactNode
}

// Brand panel on large screens, the form on its own on small ones
export function AuthShell({ children }: IAuthShellProps) {
  return (
    <main className="grid min-h-svh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <AppLogo inverted />

        <div className="relative z-10 flex max-w-md flex-col gap-8">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight">
            Your documents, organized and answerable.
          </h2>
          <ul className="flex flex-col gap-5">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <p.icon weight="duotone" className="size-5" />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{p.title}</span>
                  <span className="text-sm text-sidebar-foreground/75">
                    {p.text}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-sidebar-foreground/60">
          DocVault · private by default
        </p>

        <VaultIcon
          weight="thin"
          aria-hidden
          className="pointer-events-none absolute -right-24 -bottom-24 size-[28rem] text-white/10"
        />
      </section>

      <div className="flex flex-col items-center justify-center gap-8 p-6 lg:p-10 lg:*:data-[slot=card]:border-0 lg:*:data-[slot=card]:shadow-none">
        <AppLogo className="lg:hidden" />
        {children}
      </div>
    </main>
  )
}
