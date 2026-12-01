import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport } from "ai"
import { useMemo } from "react"
import { toast } from "sonner"
import { TAskMessage } from "@/features/ask/data/types"
import { AskPresenter } from "@/features/ask/lib/ask.presenter"

export const useAskChat = (workspaceId: string) => {
  // Each question is answered on its own: only the last one is sent
  const transport = useMemo(
    () =>
      new DefaultChatTransport<TAskMessage>({
        api: `/api/workspaces/${workspaceId}/ask`,
        prepareSendMessagesRequest: ({ messages }) => {
          const question = messages.at(-1)

          return {
            body: { question: question ? AskPresenter.textOf(question) : "" },
          }
        },
      }),
    [workspaceId]
  )
  const { messages, sendMessage, stop, status } = useChat<TAskMessage>({
    transport,
    onError: (error) => {
      toast.error(AskPresenter.toErrorMessage(error))
    },
  })

  const inProgress = status === "submitted" || status === "streaming"

  const ask = (question: string) => {
    sendMessage({ text: question })
  }

  return {
    messages,
    status,
    inProgress,
    ask,
    stop,
  }
}
