"use client"

import { ChartBarIcon } from "@phosphor-icons/react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/card"
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/shared/components/ui/chart"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/components/ui/empty"
import { TUsageDayPoint } from "@/ui/usage/data/types"
import { UsagePresenter } from "@/ui/usage/lib/usage.presenter"

const chartConfig = {
  embed: { label: "Embedding", color: "var(--chart-2)" },
  chat: { label: "Chat", color: "var(--chart-1)" },
} satisfies ChartConfig

export interface IUsageChartProps {
  days: TUsageDayPoint[]
  hasCalls: boolean
}

export function UsageChart({ days, hasCalls }: IUsageChartProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Daily cost</CardTitle>
        <CardDescription>Embeddings and chat, in US dollars</CardDescription>
      </CardHeader>
      <CardContent>
        {!hasCalls && (
          <Empty className="h-64">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <ChartBarIcon />
              </EmptyMedia>
              <EmptyTitle>No usage in this period</EmptyTitle>
              <EmptyDescription>
                Uploads and questions show up here once they call a model.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {hasCalls && (
          <ChartContainer
            config={chartConfig}
            className="aspect-auto h-64 w-full"
          >
            <BarChart data={days} margin={{ left: 4, right: 4 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={24}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={(v: number) => UsagePresenter.formatCost(v)}
              />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    formatter={(value, name) => (
                      <TooltipRow name={String(name)} value={Number(value)} />
                    )}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="embed" stackId="cost" fill="var(--color-embed)" />
              <Bar
                dataKey="chat"
                stackId="cost"
                fill="var(--color-chat)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}

function TooltipRow({ name, value }: { name: string; value: number }) {
  const config = chartConfig[name as keyof typeof chartConfig]

  return (
    <div className="flex w-full items-center gap-2">
      <span
        className="size-2.5 shrink-0 rounded-[2px]"
        style={{ backgroundColor: config?.color }}
      />
      <span className="text-muted-foreground">{config?.label ?? name}</span>
      <span className="ml-auto font-mono font-medium tabular-nums">
        {UsagePresenter.formatCost(value)}
      </span>
    </div>
  )
}
