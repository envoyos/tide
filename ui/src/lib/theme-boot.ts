/**
 * The keys the theme store reads, and the inline script that paints the stored theme before the first frame. The
 * script lives apart from the store so its text stays out of every entry chunk.
 * @stability unstable
 * @since 0.1.0
 */

/**
 * The local storage key of the light, dark or system preference.
 * @stability unstable
 * @category theme
 * @since 0.1.0
 */
export const THEME_STORAGE_KEY = "tide-theme"

/**
 * The local storage key of the accent swatch copied to `data-accent`.
 * @stability unstable
 * @category theme
 * @since 0.1.0
 */
export const ACCENT_STORAGE_KEY = "tide-accent"

/**
 * The media query the store and the boot script read to follow the system.
 * @stability unstable
 * @category theme
 * @since 0.1.0
 */
export const DARK_QUERY = "(prefers-color-scheme: dark)"

/**
 * Inline `<head>` script source. It reads local storage, then `data-default-theme` on `<html>`, then the system theme,
 * as the store does, and copies the stored accent to `data-accent`, blue when none is stored.
 * @stability unstable
 * @category theme
 * @since 0.1.0
 */
export const themeBootScript = (): string =>
  // Every byte here ships in each document, so the script is written minified. Storage can throw in private windows,
  // so each read falls back to nothing and the system theme still applies.
  `(()=>{var r=document.documentElement,g=function(k){try{return localStorage.getItem(k)}catch(e){}},p=g(${
    JSON.stringify(THEME_STORAGE_KEY)
  }),d;r.dataset.accent=g(${
    JSON.stringify(ACCENT_STORAGE_KEY)
  })||"blue";p=="light"||p=="dark"||p=="system"||(p=r.dataset.defaultTheme);d=p=="dark"||p!="light"&&matchMedia(${
    JSON.stringify(DARK_QUERY)
  }).matches;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"})()`

/**
 * A Vite plugin that prepends `themeBootScript()` to the document's `<head>`. The shape is Vite's `Plugin`, so the kit
 * needs no Vite dependency.
 * @stability unstable
 * @category theme
 * @since 0.1.0
 */
export const themeBoot = () => {
  const children = themeBootScript()

  return {
    name: "tide-theme-boot",
    transformIndexHtml: () => [{ tag: "script", children, injectTo: "head-prepend" as const }]
  }
}
