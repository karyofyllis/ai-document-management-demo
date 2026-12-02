import { z } from "zod"

export const SearchQuerySchema = z.string().trim().min(1).max(100)
