import { useCallback, useRef } from "react"

import { FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import { Form, FormField, FormSubmit, FormSummary, type FormValues } from "@envoyos/tide-ui/form"
import { Input } from "@envoyos/tide-ui/input"
import { toast } from "@envoyos/tide-ui/toast"

// Stands in for the request that sends the note.
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export default function FormError() {
  const attempts = useRef(0)
  const send = useCallback(async (values: FormValues) => {
    await wait(900)
    attempts.current += 1
    if (attempts.current % 2 === 1) {
      throw new Error("Couldn't reach the server. Check your connection and try again.")
    }
    const note = values["note"]
    toast.success(`Sent: ${typeof note === "string" ? note.trim() : ""}`)
  }, [])
  return (
    <Form onSubmit={send} className="w-full max-w-[400px]">
      <FormSummary />
      <FormField name="note">
        <FieldLabel>Deploy note</FieldLabel>
        <Input name="note" defaultValue="Retry the deployment" />
        <FieldDescription>Every other send fails, so you can see the error and the retry.</FieldDescription>
      </FormField>
      <FormSubmit>Send</FormSubmit>
    </Form>
  )
}
