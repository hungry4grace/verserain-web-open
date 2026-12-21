// 版號徽章（src/App.jsx 的 .app-brand-version）要跟 package.json 的版本一致，而且只有版號。
// 2026-12-03 曾經因為改版號時多打了 `",`，正式站的 v6.0.21／v6.0.22 徽章變成「v6.0.22”,」——
// 這個測試讓那種手滑在 test:lib 就擋下來。
// Tests: node --test src/lib/versionBadge.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const app = readFileSync(path.join(root, 'src', 'App.jsx'), 'utf8');

test('版號徽章：App.jsx 的 v 號＝package.json 的版本，而且只有版號（沒有多餘的引號、逗號、空白）', () => {
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  const m = app.match(/className="app-brand-version"[^>]*>\s*([^\n]*?)\s*<\/div>/);
  assert.ok(m, '找不到 .app-brand-version 徽章');
  assert.equal(m[1], `v${pkg.version}`);
  assert.match(m[1], /^v\d+\.\d+\.\d+$/);
});
