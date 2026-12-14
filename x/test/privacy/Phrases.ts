// X's own interface words, kept in the fixtures as X wrote them; only the people and places in them are replaced.

/** What a template's group holds: a person's name, a handle, or X's words. */
export type Slot = "name" | "handle" | "kept"

/** A line X writes around a name or handle, and what each of its groups holds. */
export interface Template {
  readonly pattern: RegExp
  readonly slots: ReadonlyArray<Slot>
}

/** Whole lines of X's interface: menus, tabs, headings, feedback and its thanks. */
export const PHRASES: ReadonlySet<string> = new Set([
  "Ad",
  "Audience",
  "Back",
  "Content",
  "Copy link",
  "Discover more",
  "Don't want to see this ad",
  "Entertainment",
  "Explore",
  "Follow",
  "Followers you know",
  "Following",
  "For you",
  "Home",
  "Liked",
  "Live",
  "Mentions",
  "More",
  "News",
  "Not interested in this",
  "Not interested in this post",
  "Notifications",
  "Only on X",
  "Other",
  "Overview",
  "Pinned",
  "Post your reply",
  "Priority",
  "Profile",
  "Promoted",
  "Rate",
  "Readers added context",
  "Readers proposed context",
  "Replies",
  "Reply",
  "Reposts",
  "See less often",
  "Share post",
  "Show less",
  "Show more",
  "Sourced from across X",
  "Spaces",
  "Sports",
  "Still gathering ratings",
  "Technology",
  "Thanks for your help.",
  "Thanks. Refresh this page to update these trends.",
  "Thanks. X will use this to make your experience better.",
  "Thanks. X will use this to make your timeline better.",
  "Thanks. You’ll see fewer posts like this.",
  "The associated content is not relevant",
  "This feedback will be used in research to improve search.",
  "This post isn't credible",
  "This post isn't relevant",
  "This post isn’t relevant",
  "This post's not helpful",
  "This trend is a duplicate",
  "This trend is abusive or harmful",
  "This trend is harmful or spammy",
  "This trend is spam",
  "Today's News",
  "Trending",
  "Trending now",
  "Video",
  "What’s happening",
  "X logo",
  "X. It’s what’s happening",
  "Your blue checkmark is here!"
])

const NAME = "(.+?)"
const HANDLE = "@?([A-Za-z0-9_]{1,15})"
const COUNT = "(\\d[\\d,.]*[KM]?)"

const template = (source: string, ...slots: ReadonlyArray<Slot>): Template => ({
  pattern: new RegExp(`^${source}$`, "du"),
  slots
})

/** Lines with a person in them: the person is replaced, X's words kept. */
export const TEMPLATES: ReadonlyArray<Template> = [
  template(`Show fewer (posts|reposts) from ${HANDLE}`, "kept", "handle"),
  template(`Thanks\\. You’ll see fewer (posts|reposts) from ${NAME}\\.`, "kept", "name"),
  template(`(Follow|Following|Unfollow|Mute|Block) @([A-Za-z0-9_]{1,15})`, "kept", "handle"),
  template(`This account is verified because it's an affiliate of @([A-Za-z0-9_]{1,15}) on X\\. Learn more`, "handle"),
  template(`${COUNT} (Likes|Bookmarks|Reposts|Replies|Views)\\. (Like|Bookmark|Repost|Reply)`, "kept", "kept", "kept"),
  template(`${NAME} and ${NAME} (liked|reposted) your (post|posts|repost|reply)`, "name", "name", "kept", "kept"),
  template(
    `${NAME} and ${COUNT} others? (liked|reposted|followed) (you|your post|your posts|your repost|your reply)`,
    "name",
    "kept",
    "kept",
    "kept"
  ),
  template(`${NAME} (liked|reposted) ${COUNT} of your (posts|reposts|replies)`, "name", "kept", "kept", "kept"),
  template(`${NAME} (liked|reposted) your (post|repost|reply)`, "name", "kept", "kept"),
  template(`${NAME} followed you`, "name"),
  template(`${NAME} and ${COUNT} others? follows?`, "name", "kept"),
  template(`${NAME} follows`, "name"),
  template(`Promoted by ${NAME}`, "name"),
  template(`Trending in ${NAME}`, "name"),
  template(`${NAME} App Store`, "name"),
  template(`by ${NAME}`, "name")
]

const SEGMENTS = [
  /^\d[\d,.]*[KM]? posts$/,
  /^\d+ (seconds?|minutes?|hours?|days?) ago$/
]

/** Whether a part of a line split at X's ` · ` is X's own words: a phrase, a count of posts, an age. */
export const isKeptSegment = (segment: string): boolean =>
  PHRASES.has(segment) || SEGMENTS.some((pattern) => pattern.test(segment))
