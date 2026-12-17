/**
 * Fictional accounts and an example week for a trial. No links to live profiles or media.
 *
 * @stability unstable
 * @category Trial
 * @since 0.0.1
 */
export const trialAccounts = [
  {
    key: "harbor",
    name: "Harbor Dispatch",
    followers: 1284,
    gains: [4, 7, 2, 14, 6, 8, 11],
    suggestions: [
      "The first boat left before sunrise. By the time we opened the gate, the only clue was a line of ripples at the end of the pier.",
      "We keep a pencil tied to the chart table with sail twine. What small fix has lasted the longest on your boat?",
      "A week of sketching the harbor from one bench, and the hardest thing to draw is still the water."
    ],
    memories: [
      "Start each dispatch with one detail from the waterfront.",
      "Readers include first-time sailors. Explain sailing terms as you go."
    ],
    posts: [
      {
        name: "Mara Bell",
        handle: "mara_astern",
        bio: "Repairs wooden dinghies at the east quay.",
        text: "Four coats of varnish later, the old rowboat is finally back on the water.",
        likes: 38
      },
      {
        name: "Kit Vale",
        handle: "kit_soundings",
        bio: "Sketches the coast on foot and by boat.",
        text: "I bring two inks to the harbor. Blue for the shoreline, rust for everything that moves.",
        likes: 61
      },
      {
        name: "Nell Cove",
        handle: "nell_tides",
        bio: "Keeps the lighthouse log and counts seabirds.",
        text: "Six terns on the channel marker this morning. Last month there were two.",
        likes: 27
      }
    ]
  },
  {
    key: "grove",
    name: "Grove Almanac",
    followers: 836,
    gains: [8, 6, 10, 1, 3, 5, 9],
    suggestions: [
      "Our first sunflower came up in the compost heap. The carefully planted row is still thinking about it.",
      "We ran out of plant labels and started writing on flat stones. Two years later we still use them.",
      "The seed swap starts with a question on every envelope. Where did you grow this last year?"
    ],
    memories: [
      "Write in the voice of the community garden crew.",
      "Include an idea that also works in a window box."
    ],
    posts: [
      {
        name: "Alba Reed",
        handle: "alba_sows",
        bio: "Tends the seed library at the garden gate.",
        text: "Someone left a packet of sweet peas with a drawing of the fence they grew on.",
        likes: 54
      },
      {
        name: "Pip Holt",
        handle: "pip_patches",
        bio: "Grows vegetables on a small balcony.",
        text: "Three square feet and a little morning sun gave us enough basil for the whole floor.",
        likes: 17
      },
      {
        name: "Jo Fern",
        handle: "jo_meadows",
        bio: "Photographs bees and plants native flowers.",
        text: "The first bee found the clover just twelve minutes after I set up the camera.",
        likes: 43
      }
    ]
  }
] as const
