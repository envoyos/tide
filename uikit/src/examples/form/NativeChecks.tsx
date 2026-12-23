import { FieldLabel } from "@envoyos/tide-ui/field"
import { Form, FormField, FormFieldError, FormSubmit, type FormValues } from "@envoyos/tide-ui/form"
import { Input } from "@envoyos/tide-ui/input"
import { toast } from "@envoyos/tide-ui/toast"

// Stands in for the request that subscribes the address.
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

async function subscribe(values: FormValues) {
  await wait(800)
  const email = values["email"]
  toast.success(`Subscribed ${typeof email === "string" ? email.trim() : ""} to the weekly summary`)
}

export default function NativeChecks() {
  return (
    <Form onSubmit={subscribe} className="w-full max-w-[400px]">
      <FormField name="email">
        <FieldLabel>Email for the weekly summary</FieldLabel>
        <Input name="email" type="email" required placeholder="you@example.com" />
        <FormFieldError />
      </FormField>
      <FormSubmit variant="secondary">Subscribe</FormSubmit>
    </Form>
  )
}
