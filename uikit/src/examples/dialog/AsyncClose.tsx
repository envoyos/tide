import { useCallback, useState } from "react"

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@envoyos/tide-ui/dialog"
import { CreditCardIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const changeSlowly = () => new Promise((resolve) => setTimeout(resolve, 1500))

export default function AsyncClose() {
  const [plan, setPlan] = useState<"Pro" | "Team">("Pro")
  const next = plan === "Pro" ? "Team" : "Pro"
  const change = useCallback(async () => {
    await changeSlowly()
    setPlan(next)
    toast.success(`You're on ${next}`, { description: "The new price shows on your next invoice." })
  }, [next])
  return (
    <div className="flex w-full max-w-[400px] items-center gap-3 rounded-xl bg-bg p-4 shadow-hairline">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-field text-icon-strong">
        <CreditCardIcon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{plan} plan</span>
        <span className="text-sm text-fg-muted">{plan === "Pro" ? "$20" : "$40"} per seat each month</span>
      </div>
      <Dialog>
        <DialogTrigger variant="outline">Switch to {next}</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Switch to {next}?</DialogTitle>
            <DialogDescription>
              {next === "Team" ?
                "The new plan starts today. You're billed the difference for this month." :
                "The new plan starts today. Your next invoice drops to $20 a seat."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose>Cancel</DialogClose>
            <DialogClose variant="primary" action={change}>
              Switch plan
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
