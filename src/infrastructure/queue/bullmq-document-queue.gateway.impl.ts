import { Queue } from "bullmq"
import {
  IDocumentQueueGateway,
  IProcessDocumentInput,
} from "@/domain/documents/ports/document-queue.gateway"
import {
  IProcessDocumentJob,
  PROCESS_DOCUMENT_QUEUE,
} from "@/infrastructure/queue/queues"
import { createRedis } from "@/infrastructure/redis/client"
import { inject, injectable } from "@/domain/shared/di"
import { INFRA_TOKENS } from "@/infrastructure/tokens"

@injectable()
export class BullMqDocumentQueueGateway implements IDocumentQueueGateway {
  private queue: Queue<IProcessDocumentJob> | null = null

  constructor(
    @inject(INFRA_TOKENS.JobMaxAttempts) private readonly maxAttempts: number
  ) {}

  // Lazy so importing the container does not open a Redis connection
  private getQueue() {
    if (!this.queue) {
      this.queue = new Queue<IProcessDocumentJob>(PROCESS_DOCUMENT_QUEUE, {
        connection: createRedis(),
      })

      // An "error" event with no listener would crash the process.
      // console, not the pino logger: pages load this module and pino's dev transport breaks there
      this.queue.on("error", (error) => {
        console.error("document queue connection failed", error)
      })
    }

    return this.queue
  }

  async enqueueProcessing(input: IProcessDocumentInput) {
    // jobId = documentId: BullMQ ignores a second add while the job exists
    await this.getQueue().add("process", input, {
      jobId: input.documentId,
      attempts: this.maxAttempts,
      backoff: { type: "exponential", delay: 5_000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    })
  }

  async requeueProcessing(input: IProcessDocumentInput) {
    const job = await this.getQueue().getJob(input.documentId)

    if (job) {
      const state = await job.getState()

      // Waiting, delayed or active: it will run (or is running) anyway
      if (state !== "completed" && state !== "failed") return

      // A finished job with the same id would make the add below a no-op
      await job.remove()
    }

    await this.enqueueProcessing(input)
  }
}
