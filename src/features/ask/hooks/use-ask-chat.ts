import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport } from "ai"
import { useMemo } from "react"
import { TAskMessage } from "@/features/ask/data/types"
import { AskPresenter } from "@/features/ask/lib/ask.presenter"

export const useAskChat = (workspaceId: string) => {
  // Each question is answered on its own: only the last one is sent
  const transport = useMemo(
    () =>
      new DefaultChatTransport<TAskMessage>({
        api: `/api/workspaces/${workspaceId}/ask`,
        prepareSendMessagesRequest: ({ messages }) => {
          const question = messages.findLast((m) => m.role === "user")

          return {
            body: { question: question ? AskPresenter.textOf(question) : "" },
          }
        },
      }),
    [workspaceId]
  )
  const {
    messages,
    sendMessage,
    regenerate,
    stop,
    setMessages,
    clearError,
    status,
    error,
  } = useChat<TAskMessage>({ transport })

  const inProgress = status === "submitted" || status === "streaming"
  const errorMessage = error ? AskPresenter.toErrorMessage(error) : null

  const ask = (question: string) => {
    sendMessage({ text: question })
  }

  const retry = () => {
    regenerate()
  }

  const clear = () => {
    stop()
    clearError()
    setMessages([])
  }

  return {
    messages,
    inProgress,
    errorMessage,
    ask,
    retry,
    stop,
    clear,
  }
}
