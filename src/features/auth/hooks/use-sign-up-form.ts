import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { authClient } from "@/core/auth-client"
import {
  SignUpSchema,
  TSignUpFormValues,
} from "@/features/auth/schemas/sign-up.schema"

export const useSignUpForm = (next: string) => {
  const router = useRouter()
  const [isRedirecting, startRedirect] = useTransition()

  const form = useForm<TSignUpFormValues>({
    resolver: zodResolver(SignUpSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
    },
  })

  const inProgress = form.formState.isSubmitting || isRedirecting

  const handleSubmit = async (data: TSignUpFormValues) => {
    const { error } = await authClient.signUp.email(data)

    if (error) {
      toast.error(error.message ?? "Could not create the account")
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
