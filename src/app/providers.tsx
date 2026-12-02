"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { useState } from "react"
import { Toaster } from "@/shared/components/ui/sonner"
import { UploadsProvider } from "@/ui/documents/components/uploads-provider"

export interface IProvidersProps {
  children: React.ReactNode
}

export function Providers({ children }: IProvidersProps) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
      })
  )

  return (
    <QueryClientProvider client={queryClient}>
      <UploadsProvider>{children}</UploadsProvider>
      <Toaster richColors />
    </QueryClientProvider>
  )
}
