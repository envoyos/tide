/**
 * The version of tide's reading of X. Every capture and every row read from one records the version that read it, so
 * a parser fix can be followed by a rebuild of what an older version read (`reparse` with "below version N").
 *
 * @since 0.0.1
 */

/**
 * The parser's version. Raise it whenever a change reads captures differently: a new shape, a new operation, a fix.
 *
 * - 1: everything read before versions were recorded (up to 2026-12-11).
 * - 2: analytics pages' posts (`contentPageQuery`), a post's state only when the response says it, slim sightings
 *   that never erase a fuller one, actions' newer request names, failures recorded per operation.
 * - 3: X's newer operation names read as their older ones (bookmark, unrepost and share actions, searches, trends,
 *   notifications), a date that isn't one failing only its item, v1 users with `null` fields, organic and news trends'
 *   context lines, a post served twice in one response merged (TweetDetail's focal post), a missing bookmark count
 *   unknown rather than 0.
 * - 4: a long post quoted within a quote read by its short text, a replied-to post without id or text no longer a
 *   failure, X's newer names for unlikes, deletions, reposts, long posts, photo tabs, lists and communities.
 *
 * @stability unstable
 * @category constants
 * @since 0.0.1
 */
export const PARSER_VERSION = 4
