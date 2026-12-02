import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { useSignInMutation } from "@/features/auth/hooks/use-auth-mutations"
import {
  SignInSchema,
  TSignInFormValues,
} from "@/features/auth/schemas/sign-in.schema"

export const useSignInForm = (next: string) => {
  const router = useRouter()
  const [isRedirecting, startRedirect] = useTransition()
  const signInMutation = useSignInMutation()

  const form = useForm<TSignInFormValues>({
    resolver: zodResolver(SignInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  const inProgress = signInMutation.isPending || isRedirecting

  const handleSubmit = (data: TSignInFormValues) => {
    signInMutation.mutate(data, {
      onSuccess: () => {
        startRedirect(() => {
          router.push(next)
          router.refresh()
        })
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
  }

  return {
    form,
    inProgress,
    handleSubmit,
  }
}
