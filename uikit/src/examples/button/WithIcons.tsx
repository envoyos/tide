import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from "@envoyos/tide-ui/alert-dialog"
import { Button } from "@envoyos/tide-ui/button"
import { ArrowRightIcon, PlusIcon, SendIcon, Trash2Icon } from "@envoyos/tide-ui/icons"

const TRASH = <Trash2Icon aria-hidden="true" />

export default function WithIcons() {
  return (
    <>
      <Button variant="secondary">
        <PlusIcon aria-hidden="true" />
        New project
      </Button>
      <Button>
        Continue
        <ArrowRightIcon aria-hidden="true" />
      </Button>
      <Button size="icon" variant="soft" aria-label="Send">
        <SendIcon aria-hidden="true" />
      </Button>
      <AlertDialog>
        <AlertDialogTrigger size="icon" aria-label="Delete">
          {TRASH}
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader icon={TRASH}>
            <AlertDialogTitle>Delete this task?</AlertDialogTitle>
            <AlertDialogDescription>Its comments and attachments are deleted with it.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction>Delete task</AlertDialogAction>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
