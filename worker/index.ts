import { Worker } from "bullmq"
import { env } from "@/core/env"
import { logger } from "@/core/logger"
import {
  IProcessDocumentJob,
  PROCESS_DOCUMENT_QUEUE,
} from "@/infrastructure/queue/queues"
import { createRedis } from "@/infrastructure/redis/client"

const connection = createRedis()

// Real processing lands in Phase 3
const worker = new Worker<IProcessDocumentJob>(
  PROCESS_DOCUMENT_QUEUE,
  async (job) => {
    logger.info({ jobId: job.id, data: job.data }, "job received")
  },
  { connection, concurrency: env.WORKER_CONCURRENCY }
)

worker.on("ready", () => {
  logger.info({ queue: PROCESS_DOCUMENT_QUEUE }, "worker listening")
})

worker.on("failed", (job, error) => {
  logger.error({ jobId: job?.id, err: error }, "job failed")
})

const shutdown = async (signal: string) => {
  logger.info({ signal }, "worker shutting down")

  await worker.close()
  await connection.quit()

  process.exit(0)
}

process.on("SIGINT", () => void shutdown("SIGINT"))
process.on("SIGTERM", () => void shutdown("SIGTERM"))
