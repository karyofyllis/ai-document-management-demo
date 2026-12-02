import { createUIMessageStream, createUIMessageStreamResponse } from "ai"
import { z } from "zod"
import { resolve } from "@/core/container"
import { AskQuestion } from "@/domain/ask/use-cases/ask-question.use-case"
import { AppError } from "@/core/errors"
import { handleRouteError, parseBody } from "@/core/http"
import { logger } from "@/core/logger"
import { requireActor } from "@/core/session"
import { ASK_QUESTION_MAX_LENGTH } from "@/domain/ask/use-cases/ask-question.use-case"
import { TAskMessage } from "@/ui/ask/data/types"
import { AskPresenter } from "@/ui/ask/lib/ask.presenter"

const AskBodySchema = z.object({
  conversationId: z.uuid("Invalid conversation"),
  messageId: z.string().min(1).max(100),
  question: z
    .string()
    .trim()
    .min(1, "Ask a question")
    .max(ASK_QUESTION_MAX_LENGTH, "The question is too long"),
})

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const actor = await requireActor()
    const input = await parseBody(req, AskBodySchema)

    // Auth, ACL and retrieval errors still map to a normal HTTP status here
    const answer = await resolve(AskQuestion).execute({
      actor,
      workspaceId,
      input,
      abortSignal: req.signal,
    })

    const stream = createUIMessageStream<TAskMessage>({
      execute: async ({ writer }) => {
        const textId = "answer"

        writer.write({ type: "start" })
        writer.write({
          type: "data-citations",
          id: "citations",
          data: answer.citations.map(AskPresenter.toCitation),
        })
        writer.write({ type: "text-start", id: textId })

        // Parts with the same id replace each other: the source list grows, a card appears once
        for await (const event of answer.events) {
          if (event.type === "text") {
            writer.write({ type: "text-delta", id: textId, delta: event.text })
          }
          if (event.type === "citations") {
            writer.write({
              type: "data-citations",
              id: "citations",
              data: event.citations.map(AskPresenter.toCitation),
            })
          }
          if (event.type === "action") {
            writer.write({
              type: "data-action",
              id: event.action.id,
              data: AskPresenter.toAgentAction(event.action),
            })
          }
          if (event.type === "tool") {
            writer.write({
              type: "data-activity",
              id: "activity",
              data: AskPresenter.toActivity(event.toolName),
            })
          }
        }

        writer.write({ type: "text-end", id: textId })
        writer.write({ type: "finish" })
      },
      onError: (error) => {
        const isExpected = error instanceof AppError && error.status < 500
        if (!isExpected) logger.error({ err: error }, "ask stream error")

        return error instanceof AppError
          ? error.message
          : "The answer could not be generated"
      },
    })

    return createUIMessageStreamResponse({
      stream,
      headers: { "Cache-Control": "private, no-store" },
    })
  } catch (error) {
    return handleRouteError(error)
  }
}
