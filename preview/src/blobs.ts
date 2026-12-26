/**
 * The preview tab's image bytes (draft images, screenshots, the profile photo), kept with the Cache API, so they
 * survive a reload as the tab's saved actions do, and stay out of session storage's few megabytes: actions and the
 * world hold only their ids. The store's name is the tab's, kept in session storage, so two tabs never share images;
 * forgetting it starts the next image in a new store.
 * @stability unstable
 * @since 0.0.1
 */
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

/**
 * Keeps `blob` as image `id`, in place of any it held before, and drops the page's old link to it.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const putBlob = (id: string, blob: Blob) =>
  open()
    .then((cache) => cache.put(keyOf(id), new Response(blob, { headers: { "content-type": blob.type } })))
    .then(() => revoke(id))

/**
 * Reads image `id`'s bytes, or `undefined` when the tab holds none.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const readBlob = (id: string): Promise<Blob | undefined> =>
  open()
    .then((cache) => cache.match(keyOf(id)))
    .then((response) => response?.blob())

/**
 * Makes a link to image `id` for this page, or `undefined` when the tab holds none. The link is made once and reused
 * until the image is replaced or forgotten.
 * @stability unstable
 * @category getters
 * @since 0.0.1
 */
export const blobUrl = (id: string): Promise<string | undefined> => {
  const known = urls.get(id)
  if (known !== undefined) return Promise.resolve(known)

  return readBlob(id).then((blob) => {
    if (blob === undefined) return undefined

    const url = URL.createObjectURL(blob)
    urls.set(id, url)
    return url
  })
}

/**
 * Forgets image `id` and revokes the page's link to it.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const deleteBlob = (id: string) => {
  revoke(id)
  return open().then((cache) => cache.delete(keyOf(id))).then(() => undefined)
}

/**
 * Forgets every image the tab kept, as its saved actions are forgotten, and revokes every link to them.
 * @stability unstable
 * @category mutations
 * @since 0.0.1
 */
export const forgetBlobs = (): Promise<unknown> => {
  const name = sessionStorage.getItem(NAME_KEY)
  sessionStorage.removeItem(NAME_KEY)
  for (const url of urls.values()) URL.revokeObjectURL(url)
  urls.clear()

  return name === null ? Promise.resolve() : caches.delete(name)
}
