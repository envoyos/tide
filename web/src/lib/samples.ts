/**
 * The shapes the captured-data screens' skeletons are measured from while they load: a post, a person, a session. Never
 * shown as content.
 * @stability unstable
 * @since 0.0.1
 */
import { Account, Handle } from "@envoyos/tide-domain/accounts/Account"
import { BrowsingSession } from "@envoyos/tide-domain/activity/Activity"
import { AccountId, UserId, XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { PostCard } from "@envoyos/tide-domain/library/PostCard"
import { XPost } from "@envoyos/tide-domain/x/XPost"
import { XUser } from "@envoyos/tide-domain/x/XUser"
import * as DateTime from "effect/DateTime"

const EPOCH = DateTime.makeUnsafe(0)

/**
 * A person on X, sized like a typical profile.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SAMPLE_PERSON = new XUser({
  id: XUserId.make("1000"),
  handle: "someone",
  name: "Someone on X",
  bio: "A line or two about who they are, as their profile puts it.",
  location: null,
  website: null,
  avatarUrl: null,
  bannerUrl: null,
  verified: false,
  verifiedType: null,
  protected: false,
  joinedAt: null,
  followers: 1_000,
  following: 100,
  posts: 1_000,
  likes: null,
  pinnedPostIds: []
})

/**
 * A captured post by `SAMPLE_PERSON`, long enough to wrap onto three lines of a card.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SAMPLE_POST = new PostCard({
  post: new XPost({
    id: XPostId.make("2000"),
    authorId: SAMPLE_PERSON.id,
    text: "A post as it was captured, long enough to wrap onto a second line of the card, and then a third one.",
    displayRange: [0, 102],
    entities: { urls: [], mentions: [], hashtags: [], cashtags: [] },
    lang: "en",
    createdAt: EPOCH,
    conversationId: null,
    replyTo: null,
    quoteOf: null,
    repostOf: null,
    isLong: false,
    media: [],
    card: null,
    poll: null,
    article: null,
    counts: { views: 1_000, likes: 10, replies: 1, reposts: 1, quotes: 0, bookmarks: 0 },
    editIds: [],
    communityNote: null,
    sensitive: false
  }),
  author: SAMPLE_PERSON,
  quoted: null
})

/**
 * An 18-minute browsing session.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SAMPLE_SESSION = new BrowsingSession({
  startedAt: EPOCH,
  endedAt: DateTime.makeUnsafe(18 * 60_000),
  pages: 9,
  read: 14,
  engaged: 3,
  style: "engaging",
  engagedShare: 0.21
})

/**
 * Three accounts with distinct ids and the same handle.
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const SAMPLE_ACCOUNTS: ReadonlyArray<Account> = [1, 2, 3].map((n) =>
  new Account({
    id: AccountId.make(`account_01jf8zq3m27ab8c4d5e6f7g8h${n}`),
    userId: UserId.make("user_01jf8zq3m27ab8c4d5e6f7g8h1"),
    xUserId: null,
    handle: Handle.make("an_account"),
    colour: "#7c7d82",
    role: "main",
    verifiedAt: EPOCH,
    createdAt: EPOCH,
    archivedAt: null
  })
)
