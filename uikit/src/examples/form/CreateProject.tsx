import { Checkbox } from "@envoyos/tide-ui/checkbox"
import { FieldDescription, FieldLabel } from "@envoyos/tide-ui/field"
import {
  Form,
  FormField,
  FormFieldError,
  type FormFieldErrors,
  FormSubmit,
  FormSummary,
  type FormValues
} from "@envoyos/tide-ui/form"
import { Input } from "@envoyos/tide-ui/input"
import { NativeSelect, NativeSelectOption } from "@envoyos/tide-ui/native-select"
import { Textarea } from "@envoyos/tide-ui/textarea"
import { toast } from "@envoyos/tide-ui/toast"

/** Addresses the server already holds, so creating them again fails. */
const TAKEN = new Set(["website", "mobile-app"])

// Stands in for the request that creates the project.
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function text(values: FormValues, name: string): string {
  const value = values[name]
  return typeof value === "string" ? value.trim() : ""
}

// A plain function. With Effect Schema, decode here and map each issue's path to its message.
function validate(values: FormValues): FormFieldErrors {
  const slug = text(values, "slug")
  const description = text(values, "description")
  return {
    slug: slug === "" ?
      "Enter a project address." :
      /^[a-z\d-]{1,32}$/.test(slug) ?
      undefined :
      "Use up to 32 lowercase letters, numbers or hyphens.",
    plan: text(values, "plan") === "" ? "Choose a plan for the project." : undefined,
    description: description.length > 160
      ? `Keep it to 160 characters; this is ${description.length}.`
      : undefined,
    terms: values["terms"] === undefined ? "Accept the terms to continue." : undefined
  }
}

async function save(values: FormValues) {
  await wait(1200)
  if (TAKEN.has(text(values, "slug").toLowerCase())) {
    return { fields: { slug: "That address is already in use." } }
  }
  toast.success(`Created ${text(values, "slug")}`)
  return undefined
}

export default function CreateProject() {
  return (
    <Form validate={validate} onSubmit={save} className="w-full max-w-[400px]">
      <FormSummary />
      <FormField name="slug">
        <FieldLabel>Project address</FieldLabel>
        <Input name="slug" placeholder="design-system" autoComplete="off" />
        <FieldDescription>Lowercase, no spaces. Try “website” to see a server error.</FieldDescription>
        <FormFieldError />
      </FormField>
      <FormField name="plan">
        <FieldLabel>Plan</FieldLabel>
        <NativeSelect name="plan" defaultValue="">
          <NativeSelectOption value="">Choose a plan</NativeSelectOption>
          <NativeSelectOption value="free">Free</NativeSelectOption>
          <NativeSelectOption value="team">Team, $12 per seat</NativeSelectOption>
        </NativeSelect>
        <FormFieldError />
      </FormField>
      <FormField name="description">
        <FieldLabel>Description</FieldLabel>
        <Textarea name="description" placeholder="What the project is about" />
        <FormFieldError />
      </FormField>
      <FormField name="terms">
        <div className="flex items-start gap-3">
          <Checkbox name="terms" value="yes" className="mt-px" />
          <FieldLabel className="text-[15px] leading-[22px] text-fg">
            I accept the terms of service and the privacy policy
          </FieldLabel>
        </div>
        <FormFieldError />
      </FormField>
      <FormSubmit block>Create project</FormSubmit>
    </Form>
  )
}
