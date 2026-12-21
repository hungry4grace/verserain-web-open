// 讀經比賽海報 — an A4 poster for a church bulletin board or the weekly
// bulletin: the contest's name and organiser, the verse range, the dates, the
// reward, and a QR code that opens the contest's invitation (/cc?id=…).
import QRCode from 'qrcode';
import { FONT, POSTER_H, POSTER_W, fitText, loadImage, roundRect } from './shopPoster.js';

// texts: { brand, brandSub, verses, dates, reward, scan, fine, site }
export async function drawContestPoster(canvas, contest, texts, url) {
  canvas.width = POSTER_W;
  canvas.height = POSTER_H;
  const ctx = canvas.getContext('2d');
  const W = POSTER_W;
  const cx = W / 2;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, POSTER_H);

  // Header band: logo + brand, as on the shop poster.
  const grad = ctx.createLinearGradient(0, 0, W, 300);
  grad.addColorStop(0, '#60a5fa');
  grad.addColorStop(1, '#1d4ed8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 300);
  const logo = await loadImage('/icons/icon-512.png');
  const brandX = logo ? 320 : cx;
  if (logo) {
    ctx.save();
    roundRect(ctx, 100, 60, 180, 180, 42);
    ctx.clip();
    ctx.drawImage(logo, 100, 60, 180, 180);
    ctx.restore();
  }
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = logo ? 'left' : 'center';
  ctx.textBaseline = 'alphabetic';
  const brandMax = logo ? W - brandX - 60 : W - 120;
  const brand = fitText(ctx, texts.brand, { weight: 900, max: 100, min: 56, maxWidth: brandMax, maxLines: 1 });
  ctx.font = `900 ${brand.size}px ${FONT}`;
  ctx.fillText(brand.lines[0] || '', brandX, 160);
  const sub = fitText(ctx, texts.brandSub, { weight: 600, max: 46, min: 28, maxWidth: brandMax, maxLines: 1 });
  ctx.font = `600 ${sub.size}px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(sub.lines[0] || '', brandX, 238);

  // Organiser + contest name
  ctx.textAlign = 'center';
  let y = 370;
  if (contest.orgPlaceName) {
    const org = fitText(ctx, `⛪ ${contest.orgPlaceName}`, { weight: 700, max: 46, min: 30, maxWidth: W - 160, maxLines: 1 });
    ctx.fillStyle = '#64748b';
    ctx.font = `700 ${org.size}px ${FONT}`;
    ctx.fillText(org.lines[0] || '', cx, y);
    y += 30;
  }
  const name = fitText(ctx, contest.name, { weight: 900, max: 100, min: 56, maxWidth: W - 160, maxLines: 2 });
  ctx.fillStyle = '#0f172a';
  ctx.font = `900 ${name.size}px ${FONT}`;
  y += name.size;
  name.lines.forEach((line, i) => ctx.fillText(line, cx, y + i * name.size * 1.15));
  y += (name.lines.length - 1) * name.size * 1.15 + 50;

  // Facts: verse range, dates, reward — in a soft panel, left-aligned.
  // The dates stay on one line: wrapping would split a time in two.
  const facts = [[texts.verses, 2], [texts.dates, 1], [texts.reward, 2]].filter(([f]) => f);
  const panelX = 110;
  const panelW = W - 220;
  const lineFits = facts.map(([f, maxLines]) => fitText(ctx, f, { weight: 700, max: 44, min: 26, maxWidth: panelW - 80, maxLines }));
  const panelH = 50 + lineFits.reduce((a, f) => a + f.lines.length * f.size * 1.3 + 22, 0);
  ctx.fillStyle = '#eff6ff';
  roundRect(ctx, panelX, y, panelW, panelH, 32);
  ctx.fill();
  ctx.textAlign = 'left';
  let fy = y + 40;
  lineFits.forEach((f) => {
    ctx.fillStyle = '#1e293b';
    ctx.font = `700 ${f.size}px ${FONT}`;
    f.lines.forEach((line) => { fy += f.size; ctx.fillText(line, panelX + 40, fy); fy += f.size * 0.3; });
    fy += 22;
  });
  y += panelH + 40;

  // Bottom: fine print + site; the QR takes the room in between.
  ctx.textAlign = 'center';
  const fineFit = fitText(ctx, texts.fine, { weight: 500, max: 30, min: 22, maxWidth: W - 200, maxLines: 3 });
  const fineLH = Math.round(fineFit.size * 1.4);
  const siteY = POSTER_H - 50;
  const fineTop = siteY - 60 - fineFit.lines.length * fineLH;
  const scanY = fineTop - 30;
  const frame = Math.max(260, Math.min(560, scanY - 70 - y));
  const qrSize = frame - 56;
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, url, { width: qrSize, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0f172a', light: '#ffffff' } });
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#2563eb';
  ctx.lineWidth = 8;
  roundRect(ctx, cx - frame / 2, y, frame, frame, 36);
  ctx.fill();
  ctx.stroke();
  ctx.drawImage(qr, cx - qrSize / 2, y + 28, qrSize, qrSize);
  ctx.fillStyle = '#2563eb';
  const scan = fitText(ctx, texts.scan, { weight: 800, max: 46, min: 30, maxWidth: W - 200, maxLines: 1 });
  ctx.font = `800 ${scan.size}px ${FONT}`;
  ctx.fillText(scan.lines[0] || '', cx, Math.min(scanY, y + frame + 60));

  ctx.fillStyle = '#64748b';
  ctx.font = `500 ${fineFit.size}px ${FONT}`;
  fineFit.lines.forEach((line, i) => ctx.fillText(line, cx, fineTop + fineFit.size + i * fineLH));
  ctx.fillStyle = '#2563eb';
  ctx.font = `800 36px ${FONT}`;
  ctx.fillText(texts.site, cx, siteY);
  return canvas;
}
