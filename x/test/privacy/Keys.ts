// The keys of X's responses, grouped by what their values are.

/** Keys whose values are X's structure: kinds, enums, dates and counts, kept as X sent them. */
export const VERBATIM_KEYS: ReadonlySet<string> = new Set([
  "__typename",
  "advertiser_account_type",
  "age",
  "analytics_type",
  "business_profile_state",
  "client_app_id",
  "component",
  "confirmationDisplayType",
  "content_type",
  "contextType",
  "context_type",
  "conversationSection",
  "conversation_section",
  "count",
  "country",
  "created_at",
  "current_from_iso",
  "current_to_iso",
  "cursorType",
  "cursor_type",
  "destination_language",
  "dimensions",
  "direction",
  "disclosureType",
  "displayType",
  "display_type",
  "editable_until_msecs",
  "edits_remaining",
  "element",
  "eligibility",
  "engagement_type",
  "ext_profile_image_shape",
  "feedbackType",
  "feedback_type",
  "footer_icon_type",
  "format",
  "from_index",
  "from_time",
  "gender",
  "heatmap_from_time_incl",
  "heatmap_to_time_excl",
  "highlighted_tweets",
  "how",
  "icon",
  "icon_name",
  "icon_type",
  "injectionType",
  "injection_type",
  "is_engaging_user_verified",
  "is_in_network",
  "iso8601_time",
  "itemType",
  "entryType",
  "kind",
  "labelText",
  "lang",
  "language",
  "loadType",
  "metric_type",
  "metric_types",
  "next_cursor_str",
  "notification_icon",
  "page",
  "parody_commentary_fan_label",
  "prev_from_iso",
  "prev_to_iso",
  "previous_cursor_str",
  "product",
  "professional_type",
  "profile_background_color",
  "profile_description_language",
  "profile_image_shape",
  "profile_interstitial_type",
  "profile_link_color",
  "profile_sidebar_border_color",
  "profile_sidebar_fill_color",
  "profile_text_color",
  "querySource",
  "rankingMode",
  "referrer",
  "requestContext",
  "requested_metrics",
  "resize",
  "role",
  "scribe_key",
  "section",
  "skip_status",
  "source_language",
  "state",
  "status",
  "timelineType",
  "timeline_type",
  "timestamp_ms",
  "to_index",
  "to_time",
  "translator_type",
  "tweetDisplayType",
  "type",
  "urlType",
  "url_type",
  "userDisplayType",
  "userLabelDisplayType",
  "userLabelType",
  "user_display_type",
  "user_label_display_type",
  "user_label_type",
  "verified_follower_count",
  "verified_type",
  "version",
  "visibility",
  "visual_style",
  "withheld_scope",
  "year_visibility"
])

/** Whether a key's values are X's structure, kept as X sent them. */
export const isVerbatimKey = (key: string) =>
  VERBATIM_KEYS.has(key) || key.startsWith("__is") || key.startsWith("include_")

/** Keys whose values are X's structure with ids and tokens in them (`tweet-<id>`, `<id>-follow`). */
export const STRUCTURAL_KEYS: ReadonlySet<string> = new Set([
  "action",
  "key",
  "media_key",
  "sortIndex",
  "sort_index",
  "testId"
])

/** Keys holding X ids. */
export const ID_KEYS: ReadonlySet<string> = new Set([
  "allTweetIds",
  "all_tweet_ids",
  "conversation_id_str",
  "edit_tweet_ids",
  "exclude_reply_user_ids",
  "focalTweetId",
  "id_str",
  "in_reply_to_status_id_str",
  "in_reply_to_tweet_id",
  "in_reply_to_user_id_str",
  "media_id",
  "pinned_tweet_ids_str",
  "postId",
  "profileUserId",
  "quoted_status_id_str",
  "restId",
  "rest_id",
  "seenTweetIds",
  "sharing_id",
  "source_status_id_str",
  "tweetId",
  "tweet_id",
  "tweet_ids_str",
  "userId",
  "userIds",
  "user_id",
  "user_id_str",
  "viewerId"
])

/** Keys holding people's ids. */
export const USER_ID_KEYS: ReadonlySet<string> = new Set([
  "exclude_reply_user_ids",
  "in_reply_to_user_id_str",
  "profileUserId",
  "userId",
  "userIds",
  "user_id",
  "user_id_str",
  "viewerId"
])

/** Keys holding X ids as JSON numbers, beside their `_str` text. */
export const NUMBER_ID_KEYS: ReadonlySet<string> = new Set([
  "id",
  "in_reply_to_status_id",
  "in_reply_to_user_id",
  "quoted_status_id"
])

/** Keys holding handles. */
export const HANDLE_KEYS: ReadonlySet<string> = new Set([
  "author",
  "in_reply_to_screen_name",
  "screenName",
  "screen_name",
  "twitter_screen_name"
])

/** Keys holding names: people's, trends', places'. */
export const NAME_KEYS: ReadonlySet<string> = new Set(["account_based_in", "display_name", "full_name", "name"])

/** When a person joined, or changed their handle: kept to the day. */
export const DAY_KEYS: ReadonlySet<string> = new Set(["last_changed_at_msec", "verified_since_msec"])

/** A card's values that are X's structure: counts, dates, settings. */
export const BINDING_VERBATIM = /_count$|_datetime_utc$|^duration_minutes$|^narrow_cast_space_type$|^api$/

/** Lists of mentions: their ids are people's. */
export const MENTIONS: ReadonlySet<string> = new Set(["user_mentions", "mention_entities"])

/** Lists of hashtags and cashtags. */
export const TAGS: ReadonlySet<string> = new Set(["hashtags", "symbols", "hashtag_entities", "cashtag_entities"])
