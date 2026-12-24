import { assert, describe, it } from "@effect/vitest"
import type { XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { parsePost } from "@envoyos/tide-x/Posts"
import type { RawTweet } from "@envoyos/tide-x/Raw"
import * as DateTime from "effect/DateTime"
import * as Result from "effect/Result"
import { postFixture, type Shape } from "../utils/Fixtures.ts"

const parse = (raw: ReturnType<typeof postFixture>) => Result.getOrThrow(parsePost(raw))

describe("parsePost, in both of X's shapes", () => {
  it.each<[Shape, { isLong: boolean; length: number; range: readonly [number, number] }]>([
    ["older", { isLong: true, length: 1725, range: [0, 1725] }],
    ["current", { isLong: true, length: 1004, range: [0, 1004] }]
  ])("%s: a long post's full note text, not X's cut", (shape, expected) => {
    const { post } = parse(postFixture("long", shape))

    assert.deepStrictEqual({ isLong: post.isLong, length: [...post.text].length, range: post.displayRange }, expected)
  })

  it.each<
    [Shape, { mediaKey: string; posterUrl: string; size: Array<number>; durationMs: number; kinds: Array<string> }]
  >([
    ["older", {
      mediaKey: "13_2130353608590356645",
      posterUrl: "https://pbs.twimg.com/amplify_video_thumb/2130353608590356645/img/Zz8abAQVY6DTtRVX.jpg",
      size: [1280, 1280],
      durationMs: 14833,
      kinds: ["application/x-mpegURL", "video/mp4", "video/mp4", "video/mp4", "video/mp4"]
    }],
    ["current", {
      mediaKey: "13_2131011413869588645",
      posterUrl: "https://pbs.twimg.com/amplify_video_thumb/2131011413869588645/img/-Zz62qELNebqHpkl.jpg",
      size: [2560, 1440],
      durationMs: 94001,
      kinds: ["application/x-mpegURL", "video/mp4", "video/mp4", "video/mp4", "video/mp4"]
    }]
  ])("%s: a video's key, poster, size, length and every variant", (shape, expected) => {
    const [video] = parse(postFixture("video", shape)).post.media

    assert.deepStrictEqual(
      video?.kind === "video" && {
        mediaKey: video.mediaKey,
        posterUrl: video.posterUrl,
        size: [video.width, video.height],
        durationMs: video.durationMs,
        kinds: video.variants.map((variant) => variant.contentType)
      },
      expected
    )
  })

  it.each<[Shape, string]>([
    ["older", "16_2130379902682132645"],
    ["current", "16_2131090795267092645"]
  ])("%s: a GIF's key and one looping MP4", (shape, mediaKey) => {
    const { post } = parse(postFixture("gif", shape))

    assert.deepStrictEqual(
      post.media.map((media) => [media.kind, media.mediaKey, media.kind === "photo" ? null : media.variants.length]),
      [["gif", mediaKey, 1]]
    )
  })

  it.each<[Shape, string, string, object]>([
    ["older", "2130349888242708645", "2130015447024660645", {
      postId: "2130516087538708645",
      userId: "1319065932399636645",
      handle: "ke_upezeli"
    }],
    ["current", "2130967335928852645", "2131019244639350949", {
      postId: "2130782962713620645",
      userId: "1749220328866836645",
      handle: "Nuzid_Irufok"
    }]
  ])("%s: a quote, a repost and a reply point at their posts", (shape, quoteOf, repostOf, replyTo) => {
    assert.strictEqual(parse(postFixture("quote", shape)).post.quoteOf, quoteOf)
    assert.strictEqual(parse(postFixture("repost", shape)).post.repostOf, repostOf)
    assert.deepStrictEqual(parse(postFixture("reply", shape)).post.replyTo, replyTo)
  })

  it.each<[Shape, object]>([
    ["older", {
      mentions: [{ handle: "ke_upezeli", xUserId: "1319065932399636645", indices: [0, 11] }],
      displayRange: [12, 119]
    }],
    ["current", {
      mentions: [{ handle: "Nuzid_Irufok", xUserId: "1749220328866836645", indices: [0, 13] }],
      displayRange: [14, 34]
    }]
  ])("%s: a reply's mention, and its shown text after it", (shape, expected) => {
    const { post } = parse(postFixture("reply", shape))

    assert.deepStrictEqual({ mentions: post.entities.mentions, displayRange: post.displayRange }, expected)
  })

  it.each<[Shape, object]>([
    ["older", {
      kind: "summary_large_image",
      url: "https://giba.example.com",
      title: "Gagu amubovet r gigume.",
      description: "U umuser togokodi enik r eposeb azub. Uriso mag-mal-alata bedar. EMU ugusezivin.",
      domain: "giba.example.com",
      image: {
        url: "https://pbs.twimg.com/card_img/2128861728211988645/Zz5OEG8J?format=jpg&name=800x419",
        width: 800,
        height: 419,
        altText: "U megafa: e rufur 3F-suzemub kubufo ezigotop luzazo om itad p Godi eveledugigo olof suzit 250 IMES."
      }
    }],
    ["current", {
      kind: "summary_large_image",
      url: "https://zafida.example.com/pubevodi/mogazi-kun-mat",
      title: "NigEpu - bonesusi/ubetiz-ata-ube: ⚠️ Lipefenuba - LEZ-VOF (UKIN 205) uvenasek at b Unutob risarol,...",
      description:
        "⚠️ Agerorarev - TEZ-NAR (UVUD 205) pakuvame ib b Gufema zibadum, anopono iz Arav - ikomoton/onidek-lid-usa",
      domain: "zafida.example.com",
      image: {
        url: "https://pbs.twimg.com/card_img/2131137154909204645/Zz1XUoNU?format=jpg&name=800x419",
        width: 800,
        height: 419,
        altText: null
      }
    }]
  ])("%s: a link card's expanded link, words and largest image", (shape, expected) => {
    assert.deepStrictEqual(parse(postFixture("card", shape)).post.card, expected)
  })

  it.each<[Shape, object]>([
    ["older", {
      id: "2123991776363540645",
      title: "Ibu in Peva Asorob Agator Esor e Gedi Kavena",
      previewText: "egukav ado amimu adiris lurozoso fil. vit ru r",
      coverUrl: "https://pbs.twimg.com/media/Zz1rEXNBJCEt2Ta.jpg",
      publishedAt: DateTime.makeUnsafe("2026-11-21T22:32:13.000Z"),
      text: null
    }],
    ["current", {
      id: "2128891780400148645",
      title: "B efam un SI evini $50 far ozun agovu. Etuv L urefo ot pupi ba sagoz vike.",
      previewText: "Fo Omuzimoga, Nonakigo vemi KO gesefi z bibot ",
      coverUrl: "https://pbs.twimg.com/media/Zz10BWuzvHrN3oY.jpg",
      publishedAt: null,
      text: null
    }]
  ])("%s: an article's title, preview, cover and when it was published", (shape, expected) => {
    const { article } = parse(postFixture("article", shape)).post

    assert.deepStrictEqual({ ...article, previewText: article?.previewText?.slice(0, 46) }, expected)
  })

  const photos = postFixture("photos")

  it.each<[Shape, RawTweet, ReadonlyArray<string>]>([
    ["older", { ...photos, edit_control: { edit_tweet_ids: ["2130205130228756000", photos.rest_id] } }, [
      "2130205130228756000",
      "2130205130228756645"
    ]],
    ["current", postFixture("edited", "current"), ["2131272052114452645", "2131272886780948645"]]
  ])("%s: an edited post's every version id", (_shape, raw, expected) => {
    assert.deepStrictEqual<ReadonlyArray<string>>(parse(raw).post.editIds, expected)
  })

  it.each<[Shape, RawTweet, string]>([
    [
      "older",
      { ...photos, birdwatch_pivot: { subtitle: { text: "Readers added context." } } },
      "Readers added context."
    ],
    ["current", postFixture("note", "current"), "Ep \"mona ominoz\" tore u'edule t latosisi"]
  ])("%s: a community note's text", (_shape, raw, expected) => {
    assert.strictEqual(parse(raw).post.communityNote?.slice(0, 40), expected)
  })
})

describe("parsePost, X's older shape (legacy)", () => {
  it("a poll: choices, votes, end and whether final", () => {
    const { post } = parse(postFixture("poll"))

    assert.deepStrictEqual(post.poll, {
      choices: [{ label: "Fer", votes: 1101 }, { label: "Za", votes: 1435 }],
      endsAt: DateTime.makeUnsafe("2026-12-09T04:10:08.000Z"),
      final: true
    })
  })

  it("photos: X's URL and the original's size", () => {
    const { post } = parse(postFixture("photos"))

    assert.deepStrictEqual(
      post.media.map((media) => media.kind === "photo" ? [media.url, media.width, media.height] : []),
      [
        ["https://pbs.twimg.com/media/Zz5OnW0LawicZsH.jpg", 2400, 1350]
      ]
    )
  })

  it("counts, views from X's string, and the date", () => {
    const { post } = parse(postFixture("poll"))

    assert.deepStrictEqual(
      { counts: post.counts, createdAt: post.createdAt },
      {
        counts: { views: 80401, likes: 116, replies: 11, reposts: 1, quotes: 0, bookmarks: 9 },
        createdAt: DateTime.makeUnsafe("2026-12-08T04:10:09.000Z")
      }
    )
  })

  it("a post never edited has no versions", () => {
    assert.deepStrictEqual(parse(postFixture("photos")).post.editIds, [])
  })

  it("what the account that saw it did: liked, bookmarked, reposted", () => {
    const raw = postFixture("photos")

    const { state } = parse({ ...raw, legacy: { ...raw.legacy, favorited: true, bookmarked: false, retweeted: true } })

    assert.deepStrictEqual(state, { liked: true, bookmarked: false, reposted: true })
  })

  it("a mention X couldn't resolve has no id", () => {
    const raw = postFixture("reply")

    const { post } = parse({
      ...raw,
      legacy: {
        ...raw.legacy,
        entities: { user_mentions: [{ screen_name: "someone", id_str: "", indices: [0, 8] }] }
      }
    })

    assert.deepStrictEqual(post.entities.mentions, [{ handle: "someone", xUserId: null, indices: [0, 8] }])
  })

  it("a date X didn't format: fails, with the date", () => {
    const raw = postFixture("photos")

    const result = parsePost({ ...raw, legacy: { ...raw.legacy, created_at: "yesterday" } })

    assert.deepStrictEqual(result, Result.fail("created_at isn't a date: yesterday"))
  })
})

describe("parsePost, X's current shape (details, counts, media_entities2)", () => {
  it("a post with photos: text, author, date, counts, views and each photo", () => {
    const { post, state } = parse(postFixture("photos", "current"))

    assert.deepStrictEqual(
      {
        id: post.id,
        authorId: post.authorId,
        start: post.text.slice(0, 63),
        displayRange: post.displayRange,
        createdAt: post.createdAt,
        conversationId: post.conversationId,
        lang: post.lang,
        counts: post.counts,
        media: post.media,
        state
      },
      {
        id: "2131046285317238949" as XPostId,
        authorId: "1499897477334036645" as XUserId,
        start: "Edov ek kib do ika zusevuf babumo Asikada utebugidi ab ifakila:",
        displayRange: [0, 1004],
        createdAt: DateTime.makeUnsafe("2026-12-10T15:20:02.000Z"),
        conversationId: "2131046285317238949" as XPostId,
        lang: "en",
        counts: { views: 45933, likes: 199, replies: 12, reposts: 17, quotes: 0, bookmarks: 69 },
        media: [
          {
            kind: "photo",
            mediaKey: "3_2131046281122934949",
            url: "https://pbs.twimg.com/media/Zz2TXRjhaqbCsLN.jpg",
            width: 1320,
            height: 1052,
            altText: null
          },
          {
            kind: "photo",
            mediaKey: "3_2131046281118740645",
            url: "https://pbs.twimg.com/media/Zz92sgiTntomKin.jpg",
            width: 1200,
            height: 1200,
            altText: null
          }
        ],
        state: { liked: false, bookmarked: false, reposted: false }
      }
    )
  })

  it("a post a notification points at has no date: the one in its id", () => {
    const raw = postFixture("reply", "current")
    const { created_at_ms: _, ...details } = raw.details!

    const { post } = parse({ ...raw, details })

    assert.deepStrictEqual(post.createdAt, DateTime.makeUnsafe("2026-12-10T05:41:58.000Z"))
  })

  it("a post with no counts: fails", () => {
    const { counts: _, ...raw } = postFixture("photos", "current")

    assert.deepStrictEqual(parsePost(raw), Result.fail("no counts in counts or legacy"))
  })
})
