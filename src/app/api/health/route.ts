import { checkHealth } from "@/core/health"

export async function GET() {
  const health = await checkHealth()

  return Response.json(health, { status: health.ok ? 200 : 503 })
}
