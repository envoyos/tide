/**
 * Which operations of X's web API tide reads. The extension and the server share this list: anything not on it is
 * dropped, and anything that touches messages, credentials, settings or payments is refused, whatever the list says.
 *
 * @since 0.0.1
 */
import type { Surface } from "@envoyos/tide-domain/x/Surface"

/**
 * What happens to a captured response: `parsed` now, `kept` for a later parser (stored, read from phase 7), `dropped`
 * (not tide's business), or `refused` (must never be kept).
 *
 * @stability unstable
 * @category models
 * @since 0.0.1
 */
export type CaptureRule = "parsed" | "kept" | "dropped" | "refused"

// What tide does with an operation: `parsed` (with the surface its posts were served on), `kept` for a later parser, or
// `background` (looked at and not wanted). `analytics` marks the account's analytics pages, captured only while the
// extension's analytics switch is on.
type Rule =
  | { readonly rule: "parsed"; readonly surface: Surface; readonly analytics?: true }
  | { readonly rule: "kept"; readonly analytics?: true }
  | { readonly rule: "background" }

// An operation X's web app now sends under a newer name: everything about it is the older name's.
interface Renamed {
  readonly renamed: string
}

const parsed = (surface: Surface): Rule => ({ rule: "parsed", surface })
const KEPT: Rule = { rule: "kept" }
const ANALYTICS: Rule = { rule: "kept", analytics: true }
const BACKGROUND: Rule = { rule: "background" }

// Every operation tide knows, by the name X sends it under. One entry each, so an operation X renames is one line here
// (`{ renamed: "…" }`), and the server, the extension and the readers all follow it.
const OPERATIONS: Readonly<Record<string, Rule | Renamed>> = {
  // The feeds and pages whose posts tide reads now.
  HomeTimeline: parsed("forYou"),
  HomeLatestTimeline: parsed("following"),
  TweetDetail: parsed("post"),
  TweetResultByRestId: parsed("post"),
  TweetResultsByRestIds: parsed("post"),
  UserByScreenName: parsed("profile"),
  UserByRestId: parsed("profile"),
  UsersByRestIds: parsed("profile"),
  UserTweets: parsed("profile"),
  UserTweetsAndReplies: parsed("profile"),
  UserOriginalsTimeline: parsed("profile"),
  UserRepliesTimeline: parsed("profile"),
  UserRepostsTimeline: parsed("profile"),
  UserMedia: parsed("profile"),
  UserHighlightsTweets: parsed("profile"),
  Likes: parsed("profile"),
  followersQuery: parsed("profile"),
  followingQuery: parsed("profile"),
  verifiedFollowersQuery: parsed("profile"),
  Followers: parsed("profile"),
  Following: parsed("profile"),
  BlueVerifiedFollowers: parsed("profile"),
  FollowersYouKnow: parsed("profile"),
  SearchTimeline: parsed("search"),
  Bookmarks: parsed("bookmarks"),
  NotificationsTimeline: parsed("notifications"),
  ExplorePage: parsed("explore"),
  GenericTimelineById: parsed("explore"),
  ListLatestTweetsTimeline: parsed("list"),
  CommunityTweetsTimeline: parsed("list"),
  SidebarUserRecommendations: parsed("other"),
  CreateTweet: parsed("other"),
  // The account's own posts on its analytics page: text, media and organic counts.
  contentPageQuery: { rule: "parsed", surface: "other", analytics: true },
  // Pages X's newer client sends under names of their own, seen in the owner's recording on 2026-12-11 (the hook
  // reported them as unknown): Explore's trends, profile tabs, articles, people lists and cards.
  AiTrendById: parsed("explore"),
  UserVideoTimeline: parsed("profile"),
  UserArticlesTweets: parsed("profile"),
  ArticleByTweetId: parsed("post"),
  userHoverCardBodyQuery: parsed("profile"),
  userFollowersQuery: parsed("profile"),
  followersYouFollowQuery: parsed("profile"),
  whoToFollowListQuery: parsed("other"),
  relevantPeopleSidebarUsersQuery: parsed("other"),

  // Kept for the parsers that come next: the account's own actions, analytics, trends, lists of people.
  FavoriteTweet: KEPT,
  UnfavoriteTweet: KEPT,
  CreateRetweet: KEPT,
  DeleteRetweet: KEPT,
  CreateBookmark: KEPT,
  DeleteBookmark: KEPT,
  CreateShareLink: KEPT,
  DeleteTweet: KEPT,
  "/1.1/friendships/create.json": KEPT,
  "/1.1/friendships/destroy.json": KEPT,
  "/2/timeline/feedback.json": KEPT,
  "/1.1/friends/following/list.json": KEPT,
  "/1.1/followers/list.json": KEPT,
  "/1.1/users/recommendations.json": KEPT,
  accountOverviewDailyQuery: ANALYTICS,
  audienceOverviewDataQuery: ANALYTICS,
  mediaMetricsQuery: ANALYTICS,
  videoListProviderQuery: ANALYTICS,
  liveOverviewProviderQuery: ANALYTICS,
  spacesOverviewProviderQuery: ANALYTICS,
  ExploreSidebar: KEPT,
  AboutAccountQuery: KEPT,
  AudioSpaceById: KEPT,

  // X's newer client names for requests tide knows (2026-12-11): the Following tab, Explore, search, likes and
  // bookmarks, a notification's detail, the trend and news sidebars, and the bookmark, undo-repost and share actions.
  HomeLatestTimelineQuery: { renamed: "HomeLatestTimeline" },
  explorePageQuery: { renamed: "ExplorePage" },
  genericTimelineQuery: { renamed: "GenericTimelineById" },
  SearchByRawQuery: { renamed: "SearchTimeline" },
  likesQuery: { renamed: "Likes" },
  BookmarkTimeline: { renamed: "Bookmarks" },
  notificationDetailQuery: { renamed: "NotificationsTimeline" },
  exploreSidebarQuery: { renamed: "ExploreSidebar" },
  newsSidebarQuery: { renamed: "ExploreSidebar" },
  BookmarkAdd: { renamed: "CreateBookmark" },
  BookmarkDelete: { renamed: "DeleteBookmark" },
  retweetButtonUnretweetMutation: { renamed: "DeleteRetweet" },
  shareButtonCreateShareLinkMutation: { renamed: "CreateShareLink" },

  // More of the newer client's names. Unlikes and photo tabs were seen in the owner's captures on 2026-12-27; the rest
  // are in the web client X served that day, with variables tide already reads.
  likeButtonControlUnfavoriteMutation: { renamed: "UnfavoriteTweet" },
  deleteTweetMutation: { renamed: "DeleteTweet" },
  useRetweetMutation: { renamed: "CreateRetweet" },
  createTweetNoteTweetMutation: { renamed: "CreateTweet" },
  UserPhotoTimeline: { renamed: "UserMedia" },
  ListTimeline: { renamed: "ListLatestTweetsTimeline" },
  communityTimelineQuery: { renamed: "CommunityTweetsTimeline" },
  communityTimelineRankedQuery: { renamed: "CommunityTweetsTimeline" },
  communityTimelineMediaQuery: { renamed: "CommunityTweetsTimeline" },

  // X's background requests looked at (2026-12-11) and not wanted: badge counts, the viewer's client context and
  // flows, feature switches and education prompts, sports and live streams, Premium and money, the compose audience
  // menu, recent searches and typeahead, topic snoozing and pinned lists. Neither kept nor reported as unknown, so the
  // drift report stays about operations nobody has looked at yet.
  fetchNotificationBadgeCountsQuery: BACKGROUND,
  "/2/badge_count/badge_count.json": BACKGROUND,
  "/1.1/graphql/viewer_context.json": BACKGROUND,
  "/1.1/flow/timeline.json": BACKGROUND,
  "/1.1/hashflags.json": BACKGROUND,
  // `POST /graphql/ces/p2`, seen on the home timeline on 2026-12-27: its answer is too small to hold a post.
  p2: BACKGROUND,
  earlyActiveUserRequestQuery: BACKGROUND,
  grokTabEducationQuery: BACKGROUND,
  videoPreferencesQuery: BACKGROUND,
  useReportNotificationsSeenMutation: BACKGROUND,
  pinnedTimelinesQuery: BACKGROUND,
  PremiumHubQuery: BACKGROUND,
  BroadcastQuery: BACKGROUND,
  recentSearchesUsersQuery: BACKGROUND,
  "/1.1/search/typeahead.json": BACKGROUND,
  globalSearchTypeaheadQuery: BACKGROUND,
  AudienceMenuCommunitiesQuery: BACKGROUND,
  smartTagAttachmentCardQuery: BACKGROUND,
  snoozeTopicsMenuQuery: BACKGROUND,
  sportsRailScoresFollowsQuery: BACKGROUND,
  UserSportsProfile: BACKGROUND,
  HistoryFoldersQuery: BACKGROUND,
  listHoverCardBodyQuery: BACKGROUND
}

const entryOf = (operation: string) => Object.hasOwn(OPERATIONS, operation) ? OPERATIONS[operation] : undefined

// `operation`'s rule, through its older name when X renamed it.
const ruleOf = (operation: string): Rule | undefined => {
  const entry = entryOf(operation)
  if (entry === undefined || !("renamed" in entry)) return entry
  const older = entryOf(entry.renamed)
  return older === undefined || "renamed" in older ? undefined : older
}

/**
 * Whether `operation` is one of X's background requests already looked at and not wanted: dropped without being
 * reported as unknown. Live stream status paths carry an id, so they match by prefix.
 *
 * @stability unstable
 * @category rules
 * @since 0.0.1
 */
export const isBackground = (operation: string): boolean =>
  ruleOf(operation)?.rule === "background" || operation.startsWith("/1.1/live_video_stream/")

// Whatever names an operation that touches direct messages, X's chat, credentials, account delegation, settings,
// sign-in or payments: never kept, even if a list above named it by mistake.
const NEVER = [
  "dm",
  "xchat",
  "inbox",
  "message",
  "jwt",
  "token",
  "delegat",
  "password",
  "login",
  "logout",
  "setting",
  "payment",
  "payusergate",
  "accountswitch",
  "subscription",
  "verify_credentials",
  "/account/"
]

/**
 * Whether `operation` (a GraphQL operation's name, or a REST path) touches what tide must never keep.
 *
 * **Example** (Messages and tokens are refused)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { isNeverKept } from "@envoyos/tide-x/Operations"
 *
 * assert.isTrue(isNeverKept("DMInboxTimeline"))
 * assert.isTrue(isNeverKept("grokAccountJwtQuery"))
 * assert.isFalse(isNeverKept("HomeTimeline"))
 * ```
 *
 * @stability unstable
 * @category predicates
 * @since 0.0.1
 */
export const isNeverKept = (operation: string): boolean => {
  const lower = operation.toLowerCase()
  return NEVER.some((fragment) => lower.includes(fragment))
}

/**
 * What happens to a response of `operation`.
 *
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const captureRule = (operation: string): CaptureRule => {
  if (isNeverKept(operation)) return "refused"
  const rule = ruleOf(operation)?.rule
  return rule === "parsed" || rule === "kept" ? rule : "dropped"
}

/**
 * The surface a parsed operation's posts were served on; `other` for anything else.
 *
 * @stability unstable
 * @category constructors
 * @since 0.0.1
 */
export const surfaceOf = (operation: string): Surface => {
  const rule = ruleOf(operation)
  return rule?.rule === "parsed" ? rule.surface : "other"
}

/**
 * Whether `operation` is a page of the account's analytics, which the extension captures only while its analytics
 * switch is on.
 *
 * @stability unstable
 * @category predicates
 * @since 0.1.0
 */
export const isAnalytics = (operation: string): boolean => {
  const rule = ruleOf(operation)
  return rule !== undefined && rule.rule !== "background" && rule.analytics === true
}

/**
 * The name tide's readers know `operation` by: X's older name for a request its web app now sends under a newer one
 * (`BookmarkAdd` is `CreateBookmark`), or `operation` itself.
 *
 * **Example** (A newer name and an unchanged one)
 *
 * ```ts import.meta.vitest
 * import { assert } from "@effect/vitest"
 * import { canonicalOperation } from "@envoyos/tide-x/Operations"
 *
 * assert.strictEqual(canonicalOperation("BookmarkAdd"), "CreateBookmark")
 * assert.strictEqual(canonicalOperation("HomeTimeline"), "HomeTimeline")
 * ```
 *
 * @stability unstable
 * @category constructors
 * @since 0.1.0
 */
export const canonicalOperation = (operation: string): string => {
  const entry = entryOf(operation)
  return entry !== undefined && "renamed" in entry ? entry.renamed : operation
}

/**
 * Every operation tide parses or keeps, for the extension's allowlist.
 *
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const ALLOWED_OPERATIONS: ReadonlyArray<string> = Object.keys(OPERATIONS).filter((operation) => {
  const rule = captureRule(operation)
  return rule === "parsed" || rule === "kept"
}).sort()
