import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { useRedirect } from "@/shared/hooks/use-redirect"
import { useSignUpMutation } from "@/ui/auth/hooks/use-auth-mutations"
import {
  SignUpSchema,
  TSignUpFormValues,
} from "@/ui/auth/schemas/sign-up.schema"

export const useSignUpForm = (next: string) => {
  const { isRedirecting, redirectTo } = useRedirect()
  const signUpMutation = useSignUpMutation()

  const form = useForm<TSignUpFormValues>({
    resolver: zodResolver(SignUpSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
    },
  })

  const inProgress = signUpMutation.isPending || isRedirecting

  const handleSubmit = (data: TSignUpFormValues) => {
    signUpMutation.mutate(data, {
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
