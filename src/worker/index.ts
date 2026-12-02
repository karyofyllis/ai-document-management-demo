import { Queue, Worker } from "bullmq"
import { container } from "@/core/container"
import { env } from "@/core/env"
import { logger } from "@/core/logger"
import { pool } from "@/infrastructure/db/client"
import {
  IProcessDocumentJob,
  MAINTENANCE_QUEUE,
  PROCESS_DOCUMENT_QUEUE,
  RECONCILE_DOCUMENTS_JOB,
} from "@/infrastructure/queue/queues"
import { createRedis } from "@/infrastructure/redis/client"

const connection = createRedis()

const processWorker = new Worker<IProcessDocumentJob>(
  PROCESS_DOCUMENT_QUEUE,
  async (job) => {
    const isFinalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1)

    // First and best effort: the preview shows while text is still extracted
    try {
      const thumbnail = await container.generateThumbnail.execute(job.data)

      logger.info({ jobId: job.id, thumbnail }, "thumbnail")
    } catch (error) {
      logger.warn({ jobId: job.id, err: error }, "thumbnail failed")
    }

    const outcome = await container.processDocument.execute({
      ...job.data,
      isFinalAttempt,
    })

    logger.info({ jobId: job.id, outcome }, "document processed")

    return outcome
  },
  { connection, concurrency: env.WORKER_CONCURRENCY }
)

// Attach before the await below, or "ready" can fire with nobody listening
processWorker.on("ready", () => {
  logger.info({ queue: PROCESS_DOCUMENT_QUEUE }, "worker listening")
})

processWorker.on("failed", (job, error) => {
  logger.error(
    { jobId: job?.id, attemptsMade: job?.attemptsMade, err: error },
    "job failed"
  )
})

// Reconciliation: DB status is the source of truth, the queue only moves work
const maintenanceQueue = new Queue(MAINTENANCE_QUEUE, { connection })

await maintenanceQueue.upsertJobScheduler(
  RECONCILE_DOCUMENTS_JOB,
  { every: env.RECONCILE_EVERY_MINUTES * 60_000 },
  { name: RECONCILE_DOCUMENTS_JOB }
)

const maintenanceWorker = new Worker(
  MAINTENANCE_QUEUE,
  async () => {
    const requeued = await container.reconcileDocuments.execute(new Date())

    if (requeued.length > 0) {
      logger.warn({ requeued }, "re-enqueued stuck documents")
    }

    return { requeued }
  },
  { connection }
)

maintenanceWorker.on("failed", (_, error) => {
  logger.error({ err: error }, "reconciliation failed")
})

const shutdown = async (signal: string) => {
  logger.info({ signal }, "worker shutting down")

  await Promise.all([processWorker.close(), maintenanceWorker.close()])
  await maintenanceQueue.close()
  await connection.quit()
  await pool.end()

  process.exit(0)
}

process.on("SIGINT", () => void shutdown("SIGINT"))
process.on("SIGTERM", () => void shutdown("SIGTERM"))
