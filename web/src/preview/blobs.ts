// The preview tab's image bytes (draft images, screenshots, the profile photo), kept with the Cache API, so they survive
// a reload as the tab's saved actions do, and stay out of session storage's few megabytes: actions and the world hold
// only their ids. The store's name is the tab's, kept in session storage, so two tabs never share images; forgetting
// it starts the next image in a new store.
const NAME_KEY = "tide:preview:blobs"

const keyOf = (id: string) => `/__preview/blob/${encodeURIComponent(id)}`

const open = () => {
  let name = sessionStorage.getItem(NAME_KEY)
  if (name === null) {
    name = `tide-preview-${crypto.randomUUID()}`
    sessionStorage.setItem(NAME_KEY, name)
  }
  return caches.open(name)
}

// The page's links to each image, made once: an `<img>` reads one as it would a signed download.
const urls = new Map<string, string>()

const revoke = (id: string) => {
  const url = urls.get(id)
  if (url !== undefined) URL.revokeObjectURL(url)
  urls.delete(id)
}

/** Keeps `blob` as image `id`, in place of any it held before. */
export const putBlob = async (id: string, blob: Blob) => {
  await (await open()).put(keyOf(id), new Response(blob, { headers: { "content-type": blob.type } }))
  revoke(id)
}

/** Image `id`'s bytes, or `undefined` when the tab holds none. */
export const readBlob = async (id: string): Promise<Blob | undefined> => {
  const response = await (await open()).match(keyOf(id))
  return response?.blob()
}

/** A link to image `id` for this page, or `undefined` when the tab holds none. */
export const blobUrl = async (id: string): Promise<string | undefined> => {
  const known = urls.get(id)
  if (known !== undefined) return known
  const blob = await readBlob(id)
  if (blob === undefined) return undefined
  const url = URL.createObjectURL(blob)
  urls.set(id, url)
  return url
}

/** Forgets image `id`. */
export const deleteBlob = async (id: string) => {
  revoke(id)
  await (await open()).delete(keyOf(id))
}

/** Forgets every image the tab kept, as its saved actions are forgotten. */
export const forgetBlobs = async () => {
  const name = sessionStorage.getItem(NAME_KEY)
  sessionStorage.removeItem(NAME_KEY)
  for (const url of urls.values()) URL.revokeObjectURL(url)
  urls.clear()
  if (name !== null) await caches.delete(name)
}
