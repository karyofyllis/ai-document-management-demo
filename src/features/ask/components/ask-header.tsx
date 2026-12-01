export interface IAskHeaderProps {
  title: string
}

export function AskHeader({ title }: IAskHeaderProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <h1 className="truncate font-heading text-xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">
        Answers come only from documents you can access.
      </p>
    </div>
  )
}
