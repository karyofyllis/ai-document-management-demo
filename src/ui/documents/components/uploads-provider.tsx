"use client"

import { createContext, useContext } from "react"
import { UploadTray } from "@/ui/documents/components/upload-tray"
import {
  TUploadTarget,
  useDocumentUploads,
} from "@/ui/documents/hooks/use-document-uploads"

type TUploadsContext = {
  handleFiles: (files: File[], target: TUploadTarget) => void
}

const UploadsContext = createContext<TUploadsContext | null>(null)

export interface IUploadsProviderProps {
  children: React.ReactNode
}

// Above the routes: changing folder or opening a file keeps uploads and the tray
export function UploadsProvider({ children }: IUploadsProviderProps) {
  const uploads = useDocumentUploads()

  return (
    <UploadsContext.Provider value={{ handleFiles: uploads.handleFiles }}>
      {children}
      <UploadTray
        items={uploads.items}
        hasFinished={uploads.hasFinished}
        onClearFinished={uploads.handleClearFinished}
      />
    </UploadsContext.Provider>
  )
}

export const useUploads = () => {
  const context = useContext(UploadsContext)
  if (!context) throw new Error("useUploads needs an UploadsProvider")

  return context
}
