// Play one stored recording (set voice / personal share / voice comment).
//
// Streams it as a file from /sets/voice-file, so a long recording starts while
// it downloads. If streaming fails before any sound (a server without that
// route, a broken file), fall back to the whole base64 download and stop
// trying the file route for the rest of this session — the same rule the
// continuous player uses.
import { setVoiceApi } from '../setVoiceApi.js';

let streamOk = true;

// For tests.
export function resetRecordingStream() { streamOk = true; }

const dataUrlFor = (res, mime) => `data:${mime || 'audio/webm'};base64,${res.data}`;

// start(audio) runs right before play(): stop whatever else is playing and
// remember this element so the caller can stop it later.
// cache: Map voiceId → data URL (only data URLs go in — a file URL is cached
// by the browser itself).
// Resolves to the playing Audio element, or null when nothing could play.
export async function playRecording({ setId, voiceId, mime, cache, start, api = setVoiceApi, AudioCtor = globalThis.Audio }) {
  if (!setId || !voiceId) return null;
  const tryPlay = async (src) => {
    const audio = new AudioCtor(src);
    start?.(audio);
    await audio.play();
    return audio;
  };
  const cached = cache?.get(voiceId);
  if (cached) return tryPlay(cached).catch(() => null);
  if (streamOk) {
    try {
      return await tryPlay(api.fileUrl(setId, voiceId, mime));
    } catch (e) {
      // Blocked autoplay isn't the server's fault — the old way would be
      // blocked too.
      if (e?.name === 'NotAllowedError') return null;
      streamOk = false;
    }
  }
  try {
    const res = await api.getAudio(setId, voiceId);
    if (!res?.data) return null;
    const dataUrl = dataUrlFor(res, mime);
    cache?.set(voiceId, dataUrl);
    return await tryPlay(dataUrl);
  } catch {
    return null;
  }
}

// ─── Next-verse prefetch ───────────────────────────────────────────────
// The continuous player downloads the NEXT verse's recording while the
// current one plays, and then plays it from memory (a blob: URL): no network
// round trips when it starts. Before this, every verse not heard before
// waited for its own download (several requests on iPhone, which first asks
// for bytes 0-1), while verses heard before were instant from the cache.
const PREFETCH_KEEP = 6;
const prefetched = new Map(); // file URL → { promise, blobUrl, failed }

export function prefetchRecording(url, { fetchImpl = globalThis.fetch, URLImpl = globalThis.URL } = {}) {
  if (!url || prefetched.has(url) || !fetchImpl || !URLImpl?.createObjectURL) return;
  const entry = { blobUrl: null, failed: false };
  entry.promise = fetchImpl(url)
    .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.blob(); })
    .then((blob) => {
      const blobUrl = URLImpl.createObjectURL(blob);
      // Evicted while downloading: nobody will ask for it.
      if (prefetched.get(url) !== entry) { URLImpl.revokeObjectURL(blobUrl); return null; }
      entry.blobUrl = blobUrl;
      return blobUrl;
    })
    .catch(() => {
      entry.failed = true;
      if (prefetched.get(url) === entry) prefetched.delete(url);
      return null;
    });
  prefetched.set(url, entry);
  while (prefetched.size > PREFETCH_KEEP) {
    const [oldUrl, old] = prefetched.entries().next().value;
    prefetched.delete(oldUrl);
    if (old.blobUrl) URLImpl.revokeObjectURL(old.blobUrl);
  }
}

// The prefetched copy of url (a blob: URL), or null when there is none. One
// still downloading is awaited — starting over on the network would be slower
// — but never longer than waitMs.
export async function prefetchedRecording(url, waitMs = 15000) {
  const entry = prefetched.get(url);
  if (!entry) return null;
  // Most recently used goes last, so eviction never takes the one playing.
  prefetched.delete(url);
  prefetched.set(url, entry);
  if (entry.blobUrl || entry.failed) return entry.blobUrl;
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve(null), waitMs); });
  const blobUrl = await Promise.race([entry.promise, timeout]);
  clearTimeout(timer);
  return blobUrl;
}

// For tests.
export function resetPrefetch() { prefetched.clear(); }
