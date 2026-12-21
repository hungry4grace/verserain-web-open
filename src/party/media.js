// Serve a recording / background-music asset as a real audio file instead of
// one big base64 JSON string, so the browser can start playing while it is
// still downloading and keep the file in its cache.
//   - chunks are the stored base64 slices (key …:<index>), joined in order
//   - Range requests get 206 Partial Content (iPhone Safari's <audio> needs
//     byte ranges to stream)
//   - the URL names one immutable recording (a re-recording gets a new id),
//     so it may be cached for a year

// Stored base64 slices → one byte array (numeric order on the trailing index;
// lexicographic order breaks past 9 chunks).
export function chunksToBytes(map) {
  const b64 = Array.from(map.entries())
    .sort((a, b) => (parseInt(a[0].slice(a[0].lastIndexOf(':') + 1), 10) || 0) - (parseInt(b[0].slice(b[0].lastIndexOf(':') + 1), 10) || 0))
    .map(([, v]) => String(v || ''))
    .join('');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// Container type from the first bytes; `hint` (the mime saved with the
// recording) is used when the bytes say nothing.
export function sniffMime(bytes, hint = '') {
  const b = bytes || new Uint8Array(0);
  const at = (i, s) => s.split('').every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'audio/webm';
  if (at(4, 'ftyp')) return 'audio/mp4';
  if (at(0, 'OggS')) return 'audio/ogg';
  if (at(0, 'RIFF') && at(8, 'WAVE')) return 'audio/wav';
  if (at(0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  const h = String(hint || '').split(';')[0].trim().toLowerCase();
  return /^(audio|video|image)\/[a-z0-9.+-]+$/.test(h) ? h : 'application/octet-stream';
}

// "bytes=a-b" | "bytes=a-" | "bytes=-n" → { start, end } (inclusive), null when
// absent, 'invalid' when unsatisfiable.
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!m) return null;
  let start; let end;
  if (m[1] === '' && m[2] === '') return 'invalid';
  if (m[1] === '') { const n = Number(m[2]); if (!n) return 'invalid'; start = Math.max(0, size - n); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (!(start <= end) || start >= size) return 'invalid';
  return { start, end };
}

export function mediaResponse(bytes, request, { mime = 'application/octet-stream', headers = {} } = {}) {
  const size = bytes.length;
  const base = {
    ...headers,
    'Content-Type': mime,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges',
  };
  const range = parseRange(request.headers.get('Range'), size);
  if (range === 'invalid') {
    return new Response(null, { status: 416, headers: { ...base, 'Content-Range': `bytes */${size}` } });
  }
  if (range) {
    const body = bytes.slice(range.start, range.end + 1);
    return new Response(request.method === 'HEAD' ? null : body, {
      status: 206,
      headers: { ...base, 'Content-Range': `bytes ${range.start}-${range.end}/${size}`, 'Content-Length': String(body.length) },
    });
  }
  return new Response(request.method === 'HEAD' ? null : bytes, { status: 200, headers: { ...base, 'Content-Length': String(size) } });
}
