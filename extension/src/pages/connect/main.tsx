import { mount } from "../page.tsx"
import { Connect } from "./Connect.tsx"
import { invitationOf } from "./Invitation.ts"

const invitation = invitationOf(location.hash)
// The code works once: it goes from the address bar and the browser's history.
history.replaceState(null, "", location.pathname)

mount(<Connect invitation={invitation} />)
