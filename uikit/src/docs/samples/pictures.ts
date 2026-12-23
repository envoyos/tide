/**
 * Pictures drawn in the page as SVG data URLs, so the catalog shows faces, banners and photos without sending a
 * single request to an image host. Each seed always draws the same picture.
 */

const PALETTES = [
  ["#1d9bf0", "#8ecdf7", "#0b4f80"],
  ["#44c67f", "#c2e4c3", "#166a2e"],
  ["#f5b442", "#ffdca8", "#8a4d00"],
  ["#ff5310", "#fbb4af", "#b32922"],
  ["#7856ff", "#d9d0ff", "#3b2a8c"],
  ["#4dafff", "#e8f5fd", "#1679bb"],
  ["#f91880", "#ffc9e2", "#8c0f49"],
  ["#00ba7c", "#c4f2e2", "#0b5e43"]
] as const

/** A 32-bit FNV-1a hash of a seed, so a sample drawing or id is stable for the same name. */
export function hash(seed: string): number {
  let value = 2_166_136_261
  for (const char of seed) {
    value = Math.imul(value ^ char.charCodeAt(0), 16_777_619)
  }
  return value >>> 0
}

const toUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`

/** A square head-and-shoulders portrait for avatars. */
export function portrait(seed: string): string {
  const value = hash(seed)
  const [main, light, dark] = PALETTES[value % PALETTES.length] ?? PALETTES[0]
  const tilt = (value >>> 8) % 24 - 12
  return toUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${light}"/>`
      + `<g transform="rotate(${tilt} 48 60)"><circle cx="48" cy="40" r="17" fill="${main}"/>`
      + `<path d="M14 100c2-22 16-32 34-32s32 10 34 32z" fill="${dark}"/></g></svg>`
  )
}

/** A landscape, a sky with a sun over two hills, at the given size. */
export function scene(seed: string, width: number, height: number): string {
  const value = hash(seed)
  const [main, light, dark] = PALETTES[value % PALETTES.length] ?? PALETTES[0]
  const sunX = width * (0.2 + ((value >>> 8) % 60) / 100)
  const sunRadius = Math.min(width, height) * 0.12
  const ridge = height * (0.45 + ((value >>> 16) % 20) / 100)
  const ground = height * 0.8
  return toUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice">`
      + `<defs><linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="${light}"/>`
      + `<stop offset="1" stop-color="${main}"/></linearGradient></defs>`
      + `<rect width="${width}" height="${height}" fill="url(#s)"/>`
      + `<circle cx="${sunX}" cy="${height * 0.32}" r="${sunRadius}" fill="#fff" fill-opacity=".7"/>`
      + `<path d="M0 ${ridge}Q${width * 0.3} ${ridge - height * 0.2} ${width * 0.6} ${ridge}`
      + `T${width} ${ridge - height * 0.05}V${height}H0z" fill="${dark}" fill-opacity=".55"/>`
      + `<path d="M0 ${ground}Q${width * 0.5} ${height * 0.6} ${width} ${ground}V${height}H0z" fill="${dark}"/>`
      + `</svg>`
  )
}

/**
 * A same-origin address that answers 404, for the demos of an image that failed to load. It sits under the page's
 * base so the artifact build, served from a sub-path, misses on its own server too.
 */
export const missingImage = (name: string): string => `${import.meta.env.BASE_URL}missing/${name}`

/** Local test media in `public/media`: a four-second MP4 and the same clip as an HLS playlist. */
export const CLIP_URL = `${import.meta.env.BASE_URL}media/clip.mp4`
export const STREAM_URL = `${import.meta.env.BASE_URL}media/stream.m3u8`
