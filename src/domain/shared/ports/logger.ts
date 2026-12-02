// For failures the domain handles without rethrowing, so they are still seen
export interface ILogger {
  warn(message: string, context?: Record<string, unknown>): void
  error(message: string, context?: Record<string, unknown>): void
}
