import { Queue, Worker } from "bullmq"
import { resolve } from "@/core/container"
import {
  ProcessDocument,
  TThumbnailResult,
} from "@/domain/documents/use-cases/process-document.use-case"
import { ReconcileAgentActions } from "@/domain/agent/use-cases/reconcile-agent-actions.use-case"
import { ReconcileDocuments } from "@/domain/documents/use-cases/reconcile-documents.use-case"
import { env } from "@/core/env"
import { logger } from "@/core/logger"
import { pool } from "@/infrastructure/db/client"
import {
  IProcessDocumentJob,
  MAINTENANCE_QUEUE,
  PROCESS_DOCUMENT_QUEUE,
  RECONCILE_DOCUMENTS_JOB,
} from "@/infrastructure/queue/queues"
import { createWorkerRedis } from "@/infrastructure/redis/client"

const connection = createWorkerRedis()

const processWorker = new Worker<IProcessDocumentJob>(
  PROCESS_DOCUMENT_QUEUE,
  async (job) => {
    const isFinalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1)

    const handleThumbnail = (thumbnail: TThumbnailResult) => {
      if (thumbnail.outcome === "failed") {
        logger.warn({ jobId: job.id, err: thumbnail.error }, "thumbnail failed")
        return
      }

      logger.info({ jobId: job.id, thumbnail: thumbnail.outcome }, "thumbnail")
    }

    const outcome = await resolve(ProcessDocument).execute({
      ...job.data,
      isFinalAttempt,
      onThumbnail: handleThumbnail,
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
    const result = await resolve(ReconcileDocuments).execute({
      now: new Date(),
    })

    const hasChanges =
      result.requeued.length > 0 ||
      result.failed.length > 0 ||
      result.deleted.length > 0

    if (hasChanges) logger.warn(result, "reconciled stuck documents")

    const actions = await resolve(ReconcileAgentActions).execute({
      now: new Date(),
    })

    if (actions.closed.length > 0) {
      logger.warn(actions, "closed agent actions with unknown outcome")
    }

    return { ...result, closedActions: actions.closed }
  },
  { connection }
)

maintenanceWorker.on("failed", (_, error) => {
  logger.error({ err: error }, "reconciliation failed")
})

// Docker sends SIGKILL after stop_grace_period: give up on slow jobs before that
const SHUTDOWN_TIMEOUT_MS = 25_000

const closeAll = async () => {
  await Promise.all([processWorker.close(), maintenanceWorker.close()])
  await maintenanceQueue.close()
  await connection.quit()
  await pool.end()
}

let isShuttingDown = false

const shutdown = async (signal: string) => {
  if (isShuttingDown) return
  isShuttingDown = true

  logger.info({ signal }, "worker shutting down")

  const timeout = new Promise<void>((resolve) => {
    setTimeout(() => {
      logger.warn("worker shutdown timed out; active jobs will be retried")
      resolve()
    }, SHUTDOWN_TIMEOUT_MS).unref()
  })

  try {
    await Promise.race([closeAll(), timeout])
  } catch (error) {
    logger.error({ err: error }, "worker shutdown failed")
  } finally {
    process.exit(0)
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"))
process.on("SIGTERM", () => void shutdown("SIGTERM"))

process.on("unhandledRejection", (error) => {
  logger.error({ err: error }, "unhandled rejection")
})
