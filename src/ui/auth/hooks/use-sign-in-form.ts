import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { useRedirect } from "@/shared/hooks/use-redirect"
import { useSignInMutation } from "@/ui/auth/hooks/use-auth-mutations"
import {
  SignInSchema,
  TSignInFormValues,
} from "@/ui/auth/schemas/sign-in.schema"

export const useSignInForm = (next: string) => {
  const { isRedirecting, redirectTo } = useRedirect()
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
        redirectTo(next)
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
