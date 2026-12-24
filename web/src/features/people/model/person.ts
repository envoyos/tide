// What the people screens say about a person: how a listed person stands with the account, and their followers over
// time.
import type { ListedPerson, PersonDetail } from "@envoyos/tide-domain/people/Person"
import type { Format } from "@envoyos/tide-ui/format"

const times = (count: number) => count === 1 ? "once" : count === 2 ? "twice" : `${count} times`

/**
 * A listed person's exchanges with the account, a sentence each: "They engaged 4 times. You engaged twice. You read 7
 * of their posts. Last contact 3 hours ago." Only what happened is said.
 */
export const exchangesLine = (
  person: Pick<ListedPerson, "fromThem" | "fromAccount" | "read" | "lastInteractionAt">,
  now: number,
  format: Format
): string | null => {
  const sentences = [
    person.fromThem === 0 ? null : `They engaged ${times(person.fromThem)}.`,
    person.fromAccount === 0 ? null : `You engaged ${times(person.fromAccount)}.`,
    person.read === 0 ? null : `You read ${person.read} of their posts.`,
    person.lastInteractionAt === null ?
      null :
      `Last contact ${format.ago(person.lastInteractionAt.epochMilliseconds, now)}.`
  ].filter((sentence) => sentence !== null)

  return sentences.length === 0 ? null : sentences.join(" ")
}

/** A point of the follower chart. */
export interface FollowerPoint {
  readonly value: number
  readonly label: string
  readonly tick: string
}

/** Their follower counts as tide saw them, oldest first, dated in the format's zone. */
export const followerPoints = (history: PersonDetail["history"], format: Format): ReadonlyArray<FollowerPoint> =>
  history
    .toSorted((a, b) => a.at.epochMilliseconds - b.at.epochMilliseconds)
    .map((point) => {
      const at = point.at.epochMilliseconds

      return { value: point.followers, label: format.date(at, { weekday: true }), tick: format.date(at) }
    })
