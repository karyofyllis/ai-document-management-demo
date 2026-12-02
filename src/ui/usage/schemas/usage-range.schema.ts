import { z } from "zod"
import { TUsageRange } from "@/domain/usage/entities/usage-report.entity"

export const DEFAULT_USAGE_RANGE: TUsageRange = 30

export const UsageRangeSchema = z
  .enum(["7", "30", "90"])
  .default("30")
  .transform((v) => Number(v) as TUsageRange)
