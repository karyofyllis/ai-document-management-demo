import { useChat } from "@ai-sdk/react"
import { useQueryClient } from "@tanstack/react-query"
import { DefaultChatTransport } from "ai"
import { useMemo } from "react"
import { TAskMessage } from "@/features/ask/data/types"
import { conversationsQueryKey } from "@/features/ask/hooks/use-conversations-query"
import { AskPresenter } from "@/features/ask/lib/ask.presenter"

export const useAskChat = (
  workspaceId: string,
  conversationId: string,
  initialMessages: TAskMessage[]
) => {
  const queryClient = useQueryClient()

  // Each question is answered on its own: only the last one is sent
  const transport = useMemo(
    () =>
      new DefaultChatTransport<TAskMessage>({
        api: `/api/workspaces/${workspaceId}/ask`,
        prepareSendMessagesRequest: ({ messages }) => {
          const question = messages.findLast((m) => m.role === "user")

          return {
            body: {
              conversationId,
              messageId: question?.id ?? "",
              question: question ? AskPresenter.textOf(question) : "",
            },
          }
        },
      }),
    [workspaceId, conversationId]
  )
  const { messages, sendMessage, regenerate, stop, status, error } =
    useChat<TAskMessage>({
      id: conversationId,
      messages: initialMessages,
      transport,
      onFinish: () => {
        queryClient.invalidateQueries({
          queryKey: conversationsQueryKey(workspaceId),
        })
      },
    })

  const inProgress = status === "submitted" || status === "streaming"
  const errorMessage = error ? AskPresenter.toErrorMessage(error) : null

  const ask = (question: string) => {
    sendMessage({ text: question })
  }

  const retry = () => {
    regenerate()
  }

  return {
    messages,
    inProgress,
    errorMessage,
    ask,
    retry,
    stop,
  }
}
