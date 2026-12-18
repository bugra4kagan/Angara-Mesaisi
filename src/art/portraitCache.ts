// Decoded character portraits, kept ready so a conversation never opens on an empty frame.
import type { PortraitMood, PortraitSpec } from '../types/game';

const deviceMemory = (globalThis.navigator as (Navigator & { deviceMemory?: number }) | undefined)?.deviceMemory ?? 4;
/** A decoded 320×320 portrait takes about 0.4 MB. */
export const PORTRAIT_CACHE_LIMIT = deviceMemory <= 2 ? 16 : 40;

interface Entry { image: HTMLImageElement; ready: boolean; done: Promise<boolean> }
const cache = new Map<string, Entry>();
const pinned = new Set<string>();

export function loadPortrait(url: string): Entry {
  const hit = cache.get(url);
  if (hit) {
    cache.delete(url);
    cache.set(url, hit);
    return hit;
  }
  const image = new Image();
  image.decoding = 'async';
  image.draggable = false;
  image.src = url;
  const entry: Entry = { image, ready: false, done: Promise.resolve(false) };
  entry.done = image.decode().then(() => (entry.ready = true), () => {
    if (cache.get(url) === entry) cache.delete(url); // let the next request try again
    return false;
  });
  cache.set(url, entry);
  for (const key of cache.keys()) {
    if (cache.size <= PORTRAIT_CACHE_LIMIT) break;
    if (!pinned.has(key) && !cache.get(key)!.image.isConnected && key !== url) cache.delete(key);
  }
  return entry;
}

let queue: string[] = [];
let working = false;
const idle = (run: () => void): void => {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 700 });
  else setTimeout(run, 60);
};

function pump(): void {
  const url = queue.shift();
  if (!url) { working = false; return; }
  void loadPortrait(url).done.then(() => idle(pump));
}

/** Decodes likely speakers one at a time while the game is idle; the latest list replaces the old queue. */
export function preloadPortraits(specs: Iterable<PortraitSpec | null | undefined>, keep = false): void {
  const urls = new Set<string>();
  for (const spec of specs) if (spec?.imageUrl) urls.add(spec.imageUrl);
  if (keep) for (const url of urls) pinned.add(url);
  queue = [...urls, ...(keep ? queue : [])].filter((url) => !cache.has(url));
  if (!working && queue.length) { working = true; idle(pump); }
}

/** Shows a portrait in `host`. The frame keeps a drawn silhouette until the picture is decoded. */
export function mountPortrait(host: HTMLElement, spec: PortraitSpec, mood: PortraitMood, alt: string): void {
  const url = spec.imageUrl ?? '';
  const entry = loadPortrait(url);
  host.classList.add('portrait-host');
  host.dataset.portrait = url;
  const show = (): void => {
    if (host.dataset.portrait !== url) return;
    // The same character can be on screen twice (menu and dialogue), so only an unused image is moved here.
    const image = entry.image.isConnected && entry.image.parentElement !== host ? entry.image.cloneNode() as HTMLImageElement : entry.image;
    image.className = `comic-portrait-img mood-${mood}`;
    image.alt = alt;
    if (image.parentElement !== host || host.childElementCount !== 1) host.replaceChildren(image);
  };
  if (entry.ready) { show(); return; }
  host.replaceChildren();
  void entry.done.then(show);
}
