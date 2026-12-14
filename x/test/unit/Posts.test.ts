import { assert, describe, it } from "@effect/vitest"
import type { XPostId, XUserId } from "@envoyos/tide-domain/Ids"
import { parsePost } from "@envoyos/tide-x/Posts"
import * as DateTime from "effect/DateTime"
import * as Result from "effect/Result"
import { postFixture } from "../utils/Fixtures.ts"

const parse = (raw: ReturnType<typeof postFixture>) => Result.getOrThrow(parsePost(raw))

describe("parsePost", () => {
  it("a long post: the full note's text, not X's cut", () => {
    const { post } = parse(postFixture("long"))

    assert.deepStrictEqual(
      { isLong: post.isLong, length: [...post.text].length, start: post.text.slice(0, 54), range: post.displayRange },
      { isLong: true, length: 1725, start: "Budamize Efigug: B'p ebuzote bal u pos agur fo uralul.", range: [0, 1725] }
    )
  })

  it("an article: title, preview, cover and when it was published", () => {
    const { post } = parse(postFixture("article"))

    assert.deepStrictEqual(
      { ...post.article, previewText: post.article?.previewText?.slice(0, 46) },
      {
        id: "2123991776363540645",
        title: "Ibu in Peva Asorob Agator Esor e Gedi Kavena",
        previewText: "egukav ado amimu adiris lurozoso fil. vit ru r",
        coverUrl: "https://pbs.twimg.com/media/Zz1rEXNBJCEt2Ta.jpg",
        publishedAt: DateTime.makeUnsafe("2026-11-21T22:32:13.000Z"),
        text: null
      }
    )
  })

  it("a poll: choices, votes, end and whether final", () => {
    const { post } = parse(postFixture("poll"))

    assert.deepStrictEqual(post.poll, {
      choices: [{ label: "Fer", votes: 1101 }, { label: "Za", votes: 1435 }],
      endsAt: DateTime.makeUnsafe("2026-12-09T04:10:08.000Z"),
      final: true
    })
  })

  it("a link card: its expanded link, words and largest image", () => {
    const { post } = parse(postFixture("card"))

    assert.deepStrictEqual(post.card, {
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

  it("a video: poster, length and every variant", () => {
    const { post } = parse(postFixture("video"))
    const [video] = post.media

    assert.deepStrictEqual(
      video?.kind === "video" && {
        posterUrl: video.posterUrl,
        durationMs: video.durationMs,
        kinds: video.variants.map((variant) => variant.contentType)
      },
      {
        posterUrl: "https://pbs.twimg.com/amplify_video_thumb/2130353608590356645/img/Zz8abAQVY6DTtRVX.jpg",
        durationMs: 14833,
        kinds: ["application/x-mpegURL", "video/mp4", "video/mp4", "video/mp4", "video/mp4"]
      }
    )
  })

  it("a GIF: one looping MP4 and its poster", () => {
    const { post } = parse(postFixture("gif"))

    assert.deepStrictEqual(
      post.media.map((media) => [media.kind, media.kind === "photo" ? null : media.variants.length]),
      [
        ["gif", 1]
      ]
    )
  })

  it("a quote, a repost and a reply point at their posts", () => {
    assert.strictEqual(parse(postFixture("quote")).post.quoteOf, "2130349888242708645")
    assert.strictEqual(parse(postFixture("repost")).post.repostOf, "2130015447024660645")
    assert.deepStrictEqual(parse(postFixture("reply")).post.replyTo, {
      postId: "2130516087538708645" as XPostId,
      userId: "1319065932399636645" as XUserId,
      handle: "ke_upezeli"
    })
  })

  it("a reply's shown text starts after the mentions it opens with", () => {
    const { post } = parse(postFixture("reply"))

    assert.deepStrictEqual(post.displayRange, [12, 119])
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

  it("an edited post: every version's id", () => {
    const raw = postFixture("photos")

    const { post } = parse({ ...raw, edit_control: { edit_tweet_ids: ["2130205130228756000", raw.rest_id] } })

    assert.deepStrictEqual<ReadonlyArray<string>>(post.editIds, ["2130205130228756000", "2130205130228756645"])
  })

  it("a post never edited has no versions", () => {
    assert.deepStrictEqual(parse(postFixture("photos")).post.editIds, [])
  })

  it("a community note's text", () => {
    const { post } = parse({
      ...postFixture("photos"),
      birdwatch_pivot: { subtitle: { text: "Readers added context." } }
    })

    assert.strictEqual(post.communityNote, "Readers added context.")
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

  it("a long post: the full note's text, not X's cut", () => {
    const { post } = parse(postFixture("long", "current"))

    assert.deepStrictEqual(
      { isLong: post.isLong, length: [...post.text].length, range: post.displayRange },
      { isLong: true, length: 1004, range: [0, 1004] }
    )
  })

  it("a video: its key, poster, size, length and every variant", () => {
    const [video] = parse(postFixture("video", "current")).post.media

    assert.deepStrictEqual(
      video?.kind === "video" && {
        mediaKey: video.mediaKey,
        posterUrl: video.posterUrl,
        size: [video.width, video.height],
        durationMs: video.durationMs,
        kinds: video.variants.map((variant) => variant.contentType)
      },
      {
        mediaKey: "13_2131011413869588645",
        posterUrl: "https://pbs.twimg.com/amplify_video_thumb/2131011413869588645/img/-Zz62qELNebqHpkl.jpg",
        size: [2560, 1440],
        durationMs: 94001,
        kinds: ["application/x-mpegURL", "video/mp4", "video/mp4", "video/mp4", "video/mp4"]
      }
    )
  })

  it("a GIF: its key and one looping MP4", () => {
    const { post } = parse(postFixture("gif", "current"))

    assert.deepStrictEqual(
      post.media.map((media) => [media.kind, media.mediaKey, media.kind === "photo" ? null : media.variants.length]),
      [["gif", "16_2131090795267092645", 1]]
    )
  })

  it("a quote, a repost and a reply point at their posts", () => {
    assert.strictEqual(parse(postFixture("quote", "current")).post.quoteOf, "2130967335928852645")
    assert.strictEqual(parse(postFixture("repost", "current")).post.repostOf, "2131019244639350949")
    assert.deepStrictEqual(parse(postFixture("reply", "current")).post.replyTo, {
      postId: "2130782962713620645" as XPostId,
      userId: "1749220328866836645" as XUserId,
      handle: "Nuzid_Irufok"
    })
  })

  it("a reply: its mention, and its shown text after it", () => {
    const { post } = parse(postFixture("reply", "current"))

    assert.deepStrictEqual(
      { mentions: post.entities.mentions, displayRange: post.displayRange },
      {
        mentions: [{ handle: "Nuzid_Irufok", xUserId: "1749220328866836645" as XUserId, indices: [0, 13] }],
        displayRange: [14, 34]
      }
    )
  })

  it("a link card: its expanded link, words and largest image", () => {
    const { post } = parse(postFixture("card", "current"))

    assert.deepStrictEqual(post.card, {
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
    })
  })

  it("an article: its id, title and cover", () => {
    const { article } = parse(postFixture("article", "current")).post

    assert.deepStrictEqual(
      { id: article?.id, title: article?.title, coverUrl: article?.coverUrl },
      {
        id: "2128891780400148645",
        title: "B efam un SI evini $50 far ozun agovu. Etuv L urefo ot pupi ba sagoz vike.",
        coverUrl: "https://pbs.twimg.com/media/Zz10BWuzvHrN3oY.jpg"
      }
    )
  })

  it("an edited post: every version's id", () => {
    assert.deepStrictEqual<ReadonlyArray<string>>(parse(postFixture("edited", "current")).post.editIds, [
      "2131272052114452645",
      "2131272886780948645"
    ])
  })

  it("a community note's text", () => {
    assert.strictEqual(
      parse(postFixture("note", "current")).post.communityNote?.slice(0, 40),
      "Ep \"mona ominoz\" tore u'edule t latosisi"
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
