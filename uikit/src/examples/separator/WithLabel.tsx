import { Button } from "@envoyos/tide-ui/button"
import { Building2Icon, KeyRoundIcon, MailIcon } from "@envoyos/tide-ui/icons"
import { Separator } from "@envoyos/tide-ui/separator"
import { toast } from "@envoyos/tide-ui/toast"

import { teamMember } from "../../docs/samples/team.ts"

const GABRIEL = teamMember("gabe_stone")

const withSso = () => toast("Redirecting to your identity provider")
const withPasskey = () => toast("Continuing with a passkey")
const withEmail = () =>
  toast.success("Check your inbox", { description: `We sent a sign-in link to ${GABRIEL.email}.` })

export default function WithLabel() {
  return (
    <div className="flex w-full max-w-[360px] flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Button variant="outline" block onClick={withSso}>
          <Building2Icon aria-hidden="true" />
          Continue with SSO
        </Button>
        <Button variant="outline" block onClick={withPasskey}>
          <KeyRoundIcon aria-hidden="true" />
          Continue with a passkey
        </Button>
      </div>
      <Separator label="or" />
      <Button block onClick={withEmail}>
        <MailIcon aria-hidden="true" />
        Email me a sign-in link
      </Button>
    </div>
  )
}
