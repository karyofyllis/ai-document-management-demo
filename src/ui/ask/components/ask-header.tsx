export interface IAskHeaderProps {
  title: string
}

export function AskHeader({ title }: IAskHeaderProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-1">
      <h1 className="truncate text-2xl font-semibold tracking-tight">
        {title}
      </h1>
      <p className="text-sm text-muted-foreground">
        Answers come only from documents you can access.
      </p>
    </div>
  )
}
