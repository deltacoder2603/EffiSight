/**
 * Resolves packaged files in both the Chrome extension and a local preview server.
 */
export function assetUrl(path) {
  if (globalThis.chrome?.runtime?.getURL) {
    return chrome.runtime.getURL(path);
  }
  return new URL(path, `${location.origin}/`).href;
}
