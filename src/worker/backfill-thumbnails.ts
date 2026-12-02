import { container } from "@/core/container"
import { logger } from "@/core/logger"
import { pool } from "@/infrastructure/db/client"

const { created, failures } = await container.backfillThumbnails.execute()

failures.forEach((f) => {
  logger.warn(f, "thumbnail failed")
})
logger.info({ created, failed: failures.length }, "thumbnail backfill done")

await pool.end()
