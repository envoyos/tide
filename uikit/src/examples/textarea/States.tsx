import { Field, FieldError, FieldLabel } from "@envoyos/tide-ui/field"
import { Textarea } from "@envoyos/tide-ui/textarea"

export default function States() {
  return (
    <div className="grid w-full max-w-[560px] grid-cols-1 gap-5 sm:grid-cols-2">
      <Field disabled>
        <FieldLabel>Disabled</FieldLabel>
        <Textarea defaultValue="Locked while the invoice is being processed." />
      </Field>
      <Field invalid>
        <FieldLabel>Invalid</FieldLabel>
        <Textarea defaultValue="<script>" />
        <FieldError>Remove the HTML tags.</FieldError>
      </Field>
      <Field>
        <FieldLabel>Read-only</FieldLabel>
        <Textarea readOnly defaultValue="Invoices are emailed on the first of each month." />
      </Field>
      <Field>
        <FieldLabel>Long text</FieldLabel>
        <Textarea
          defaultValue={"Line one of a long note.\nLine two keeps going.\nLine three.\nLine four.\nLine five.\nLine six.\nLine seven.\nLine eight.\nLine nine.\nLine ten, and now it scrolls inside the well instead of growing."}
        />
      </Field>
    </div>
  )
}
