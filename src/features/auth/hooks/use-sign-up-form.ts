import { zodResolver } from "@hookform/resolvers/zod"
import { useRouter } from "next/navigation"
import { useTransition } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { useSignUpMutation } from "@/features/auth/hooks/use-auth-mutations"
import {
  SignUpSchema,
  TSignUpFormValues,
} from "@/features/auth/schemas/sign-up.schema"

export const useSignUpForm = (next: string) => {
  const router = useRouter()
  const [isRedirecting, startRedirect] = useTransition()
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
