import { TDocumentRow, TItemActions } from "@/ui/documents/data/types"

// Moving changes who can see it: it takes sharing rights, and members and above
export const canMoveDocument = (
  document: TDocumentRow,
  actions: TItemActions
) => document.canShare && actions.canMove
