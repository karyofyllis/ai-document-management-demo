import { resolve } from "@/core/container"
import { BackfillThumbnails } from "@/domain/documents/use-cases/backfill-thumbnails.use-case"
import { logger } from "@/core/logger"
import { pool } from "@/infrastructure/db/client"

const { created, failures } = await resolve(BackfillThumbnails).execute()

failures.forEach((f) => {
  logger.warn(f, "thumbnail failed")
})
logger.info({ created, failed: failures.length }, "thumbnail backfill done")

await pool.end()
