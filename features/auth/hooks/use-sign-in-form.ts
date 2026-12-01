import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { authClient } from "@/core/auth-client"
import {
  SignInSchema,
  TSignInFormValues,
} from "@/features/auth/schemas/sign-in.schema"

export const useSignInForm = (next: string) => {
  const router = useRouter()
  const [isRedirecting, startRedirect] = useTransition()

  const form = useForm<TSignInFormValues>({
    resolver: zodResolver(SignInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  const inProgress = form.formState.isSubmitting || isRedirecting

  const handleSubmit = async (data: TSignInFormValues) => {
    const { error } = await authClient.signIn.email(data)

    if (error) {
      toast.error(error.message ?? "Could not sign in")
      return
    }

    startRedirect(() => {
      router.push(next)
      router.refresh()
    })
  }

  return {
    form,
    inProgress,
    handleSubmit,
  }
}
