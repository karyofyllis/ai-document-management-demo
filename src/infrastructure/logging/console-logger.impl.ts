import { ILogger } from "@/domain/shared/ports/logger"
import { injectable } from "@/domain/shared/di"

// console, not the pino logger: pages load the container and pino's dev transport breaks there
@injectable()
export class ConsoleLogger implements ILogger {
  warn(message: string, context?: Record<string, unknown>) {
    console.warn(message, context ?? {})
  }

  error(message: string, context?: Record<string, unknown>) {
    console.error(message, context ?? {})
  }
}
