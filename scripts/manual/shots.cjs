// 使用手冊的截圖（public/manual/shots/<zh|en>/*.jpg）。
// 先 npm run build && npx vite preview --port 4325，再：
//   NODE_PATH=<playwright 所在的 node_modules> node scripts/manual/shots.cjs <zh|en> [today,cards,...]
// 地圖的玩家用假資料（本機預覽沒有 /api）；其他畫面是真的 App。
const { chromium } = require('playwright');
const LANG = process.argv[2] || 'zh';
const ONLY = (process.argv[3] || '').split(',').filter(Boolean);
const VERSION = LANG === 'zh' ? 'cuv' : 'esv';
const T = (zh, en) => (LANG === 'zh' ? zh : en);
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'public/manual/shots', LANG);
let SETHASH = 'versesets/gospel-of-john';
require('fs').mkdirSync(OUT, { recursive: true });
const today = new Date().toLocaleDateString('en-CA');
const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString('en-CA'); };
const garden = { _activity: {} };
for (let i = 0; i < 6; i++) garden._activity[day(i)] = 3;
const refs = ['約翰福音 3:16', '約翰福音 1:1', '詩篇 23:1', '腓立比書 4:13', '羅馬書 8:28', '箴言 3:5', '以賽亞書 40:31', '馬太福音 6:33'];
refs.forEach((r, i) => { garden[r] = { stage: [10, 10, 7, 5, 10, 3, 8, 10][i], fruits: [2, 0, 0, 0, 1, 0, 0, 3][i] }; });

async function newPage(browser, extra = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 120)));
  const MOD = path.join(ROOT, 'node_modules/three-globe/example/img') + '/';
  await page.route(/unpkg\.com\/three-globe\/example\/img\//, (r) => r.fulfill({ path: MOD + r.request().url().split('/').pop() }));
  const cities = [[25.03,121.56,'台北'],[22.63,120.30,'高雄'],[24.15,120.67,'台中'],[23.48,120.45,'嘉義'],[37.57,126.98,'Seoul'],[35.68,139.69,'Tokyo'],[1.35,103.82,'Singapore'],[3.14,101.69,'Kuala Lumpur'],[-6.2,106.85,'Jakarta'],[14.6,120.98,'Manila'],[13.75,100.5,'Bangkok'],[22.32,114.17,'Hong Kong'],[31.23,121.47,'Shanghai'],[34.05,-118.24,'Los Angeles'],[37.77,-122.42,'San Francisco'],[40.71,-74.0,'New York'],[43.65,-79.38,'Toronto'],[51.5,-0.12,'London'],[52.52,13.4,'Berlin'],[48.85,2.35,'Paris'],[31.77,35.21,'Jerusalem'],[-33.87,151.21,'Sydney'],[-23.55,-46.63,'São Paulo'],[19.43,-99.13,'Mexico City'],[35.69,51.39,'Tehran'],[28.61,77.2,'Delhi'],[10.82,106.63,'Ho Chi Minh'],[16.87,96.2,'Yangon'],[41.01,28.98,'Istanbul'],[55.75,37.62,'Moscow']];
  const names = ['Grace','Joy','Hope','Faith','Peace','恩恩','喜樂','平安','Daniel','Ruth','Esther','Samuel','Hannah','Micah','Lydia'];
  const players = cities.map(([lat,lng,city],i) => ({ name: names[i % names.length] + (i >= names.length ? ' ' + (i+1) : ''), lat: lat + (i%3)*0.3, lng: lng + (i%2)*0.3, city, updatedAt: Date.now() - i * 600000 }));
  const ESV = { 'Genesis 1:1': 'In the beginning, God created the heavens and the earth.', '1 John 4:19': 'We love because he first loved us.', 'Psalms 56:3': 'When I am afraid, I put my trust in you.', 'Psalms 23:1': 'The LORD is my shepherd; I shall not want.' };
  await page.route(/\/api\/esv-passage/, (r) => { const q = decodeURIComponent(r.request().url().split('q=')[1] || ''); return r.fulfill({ json: ESV[q] ? { text: ESV[q] } : {} }); });
  await page.route(/\/api\/get-player-map/, (r) => r.fulfill({ json: players }));
  await page.addInitScript(([VERSION, garden, extra]) => {
    localStorage.setItem('verseRain_version', VERSION);
    localStorage.setItem('verserain_onboarding_done', '1');
    localStorage.setItem('verseRain_gardenData', JSON.stringify(garden));
    localStorage.setItem('verserain_streak_celebrated', '6'); localStorage.setItem('verserain_streak_celebrated_day', new Date().toLocaleDateString('en-CA'));
    for (const [k, v] of Object.entries(extra)) localStorage.setItem(k, v);
    const synth = { speaking: false, pending: false, paused: false, getVoices: () => [], speak(u) { setTimeout(() => { u.onstart && u.onstart(); setTimeout(() => u.onend && u.onend(), 2500); }, 5); }, cancel() {}, pause() {}, resume() {}, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  }, [VERSION, garden, extra]);
  return page;
}
const shot = async (page, name, opts = {}) => { await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 72, ...opts }); console.log('shot', name); };
const want = (n) => !ONLY.length || ONLY.includes(n);

(async () => {
  const browser = await chromium.launch();
  const go = async (page, hash, wait = 3500) => { await page.goto('http://localhost:4325/' + (hash ? '#' + hash : '')); await page.waitForTimeout(wait); };

  if (LANG === 'en') {
    const p = await newPage(browser); await go(p, 'versesets');
    await p.getByText('Most Popular Verses', { exact: true }).first().click(); await p.waitForTimeout(2500);
    SETHASH = decodeURIComponent(new URL(p.url()).hash.slice(1)); console.log('en set', SETHASH); await p.close();
  }
  if (want('today')) { const p = await newPage(browser); await go(p, ''); await shot(p, 'today'); await p.close(); }
  if (want('listen')) {
    const p = await newPage(browser); await go(p, '');
    await p.getByTestId('today-verse').getByRole('button', { name: T('聆聽', 'Listen') }).click(); await p.waitForTimeout(1500);
    const b = p.locator('button').filter({ hasText: /開始朗讀|Start/ }).first(); if (await b.count()) { await b.click(); }
    await p.waitForTimeout(7000); await shot(p, 'listen'); await p.close();
  }
  if (want('sets')) { const p = await newPage(browser); await go(p, 'versesets'); await shot(p, 'sets'); await p.close(); }
  if (want('set') || want('setup') || want('rain') || want('square')) {
    const p = await newPage(browser); await go(p, SETHASH);
    if (want('set')) await shot(p, 'set');
    const open = async () => { await p.locator('button[title="' + T('挑戰這節經文', 'Challenge this verse') + '"]').first().click(); await p.waitForTimeout(1200); };
    if (want('setup')) { await open(); await p.getByTestId('challenge-mode-square_solo').click(); await p.waitForTimeout(300); await shot(p, 'setup'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); }
    if (want('square')) { await go(p, SETHASH); await open(); await p.getByTestId('challenge-mode-square_solo').click(); await p.getByTestId('challenge-start').click(); await p.waitForTimeout(6500); await shot(p, 'square'); }
    if (want('rain')) { await go(p, SETHASH); await open(); await p.getByTestId('challenge-mode-rain_solo').click(); await p.getByTestId('challenge-start').click(); await p.waitForTimeout(7000); await shot(p, 'rain'); }
    await p.close();
  }
  if (want('cards')) {
    const p = await newPage(browser); await go(p, SETHASH);
    await p.locator('button[title="' + T('挑戰這節經文', 'Challenge this verse') + '"]').first().click(); await p.waitForTimeout(1200);
    await p.getByTestId('challenge-mode-match_solo').click(); await p.getByTestId('challenge-start').click(); await p.waitForTimeout(900);
    await p.getByTestId('fc-start').click(); await p.waitForTimeout(400);
    const keys = await p.locator('[data-testid^=fc-card-]').evaluateAll((els) => els.map((e) => e.dataset.key));
    const done = new Set(); let pairs = 0;
    for (let i = 0; i < keys.length && pairs < 3; i++) { if (done.has(i)) continue; const j = keys.findIndex((k, x) => x !== i && k === keys[i]); await p.getByTestId(`fc-card-${i}`).click(); await p.getByTestId(`fc-card-${j}`).click(); done.add(i); done.add(j); pairs++; await p.waitForTimeout(500); }
    const k = keys.findIndex((_, x) => !done.has(x)); await p.getByTestId(`fc-card-${k}`).click(); await p.waitForTimeout(700);
    await shot(p, 'cards'); await p.close();
  }
  if (want('garden')) { const p = await newPage(browser); await go(p, 'garden', 4500); await shot(p, 'garden'); await p.close(); }
  if (want('play')) { const p = await newPage(browser, { verserain_player_name: T('小羊', 'Lamb') }); await go(p, 'multiplayer'); await shot(p, 'play'); await p.close(); }
  if (want('editor')) {
    const p = await newPage(browser, { verserain_player_name: T('小羊', 'Lamb'), verserain_player_email: 'demo@example.com', verserain_session_key: 'demo' });
    await go(p, 'custom_verses', 4000);
    const c = p.locator('button').filter({ hasText: T('建立新經文組', 'Create') }).first(); if (await c.count()) { await c.click(); await p.waitForTimeout(1500); }
    await shot(p, 'editor'); await p.close();
  }
  if (want('map')) { const p = await newPage(browser); await go(p, 'map', 5000); const g = p.getByRole('button', { name: /3D/ }); if (await g.count()) { await g.first().click(); await p.waitForTimeout(6000); } await shot(p, 'map'); await p.close(); }
  if (want('settings')) { const p = await newPage(browser); await go(p, 'settings'); await shot(p, 'settings'); await p.close(); }
  if (want('parasha')) { const p = await newPage(browser); await go(p, 'parasha'); await shot(p, 'parasha'); await p.close(); }
  await browser.close();
})();
