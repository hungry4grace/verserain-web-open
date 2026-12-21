// Save or print a poster drawn on a canvas (shop poster, contest poster).
// Phones get the share sheet (save to Photos, AirDrop, print); elsewhere a
// download. Printing sends just the image, one A4 page, from a hidden iframe.

export function savePosterCanvas(canvas, { fileName, title }) {
  if (!canvas) return;
  canvas.toBlob(async (blob) => {
    if (!blob) return;
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, 'image/png');
}

export function printPosterCanvas(canvas, { fileName, onError }) {
  if (!canvas) return;
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write(`<!doctype html><html><head><title>${fileName}</title><style>@page{size:A4 portrait;margin:0}html,body{margin:0}img{display:block;width:100%;height:auto}</style></head><body><img src="${canvas.toDataURL('image/png')}"></body></html>`);
  doc.close();
  const img = doc.querySelector('img');
  const go = () => {
    try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch { onError?.(); }
    setTimeout(() => frame.remove(), 60000);
  };
  if (img.complete) go(); else img.onload = go;
}
