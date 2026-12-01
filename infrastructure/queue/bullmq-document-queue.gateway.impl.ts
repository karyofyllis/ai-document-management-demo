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

export class BullMqDocumentQueueGateway implements IDocumentQueueGateway {
  private queue: Queue<IProcessDocumentJob> | null = null

  constructor(private readonly maxAttempts: number) {}

  // Lazy so importing the container does not open a Redis connection
  private getQueue() {
    if (!this.queue) {
      this.queue = new Queue<IProcessDocumentJob>(PROCESS_DOCUMENT_QUEUE, {
        connection: createRedis(),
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
}
