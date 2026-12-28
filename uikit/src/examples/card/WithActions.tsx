import { useCallback, useState } from "react"

import { Badge } from "@envoyos/tide-ui/badge"
import { Button } from "@envoyos/tide-ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@envoyos/tide-ui/card"
import { CreditCardIcon, SparklesIcon } from "@envoyos/tide-ui/icons"
import { toast } from "@envoyos/tide-ui/toast"

const upgrade = () =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, 1200)
  })

export default function WithActions() {
  const [pro, setPro] = useState(false)
  const buy = useCallback(async () => {
    await upgrade()
    setPro(true)
    toast.success("Welcome to Pro", { description: "Your card ending 4242 was charged $12." })
  }, [])
  const downgrade = useCallback(() => {
    setPro(false)
    toast("Back on the Free plan")
  }, [])
  return (
    <Card className="w-full max-w-[360px]">
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>{pro ? "You're on Pro" : "Upgrade to Pro"}</CardTitle>
          {pro ?
            (
              <Badge tone="live" dot>
                Active
              </Badge>
            ) :
            (
              <Badge tone="accent">
                <SparklesIcon aria-hidden="true" />
                Popular
              </Badge>
            )}
        </div>
        <CardDescription>Unlimited projects and priority support</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex h-12 items-center justify-between rounded-md bg-field px-4 text-[15px]">
          <span className="flex items-center gap-2 font-medium">
            <CreditCardIcon aria-hidden="true" className="size-4 text-icon" />
            Billing
          </span>
          <span className="text-fg-muted">{pro ? "Renews Jan 11" : "$12 per month"}</span>
        </div>
      </CardContent>
      <CardFooter>
        {pro ?
          (
            <Button block variant="secondary" onClick={downgrade}>
              Cancel plan
            </Button>
          ) :
          (
            <Button block onClick={buy}>
              Upgrade now
            </Button>
          )}
      </CardFooter>
    </Card>
  )
}
