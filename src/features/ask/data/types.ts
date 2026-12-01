import { UIMessage } from "ai"

export type TCitation = {
  n: number
  documentId: string
  title: string
  page: number | null
  label: string
}

export type TAskMessage = UIMessage<never, { citations: TCitation[] }>

export type TAnswerSegment =
  | { type: "text"; text: string }
  | { type: "citation"; n: number; citation: TCitation | null }
