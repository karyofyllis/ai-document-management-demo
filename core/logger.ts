import pino from "pino"
import { env } from "@/core/env"

export const logger = pino({
  level: env.LOG_LEVEL,
  base: { service: "docvault" },
  transport:
    env.NODE_ENV === "development"
      ? { target: "pino-pretty", options: { colorize: true } }
      : undefined,
})

export type TLogger = typeof logger
