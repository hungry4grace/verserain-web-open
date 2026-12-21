// 使用手冊（瑞爸 2026-11-27）：介紹經文雨和所有主要功能，附截圖。
// 中文介面看中文（简中看简体），其他介面語言看各自的翻譯（src/lib/manualI18n/），
// 還沒翻譯的看英文；內容在 src/lib/manualContent.js。
// 「今日」標題旁的「使用手冊」、我的 → 使用說明、園子的「完整規則」都連到這裡
// （完整規則跳到 #manual-score）。
import { Bug, CloudRain, Compass, Headphones, Layers, Library, Map, PencilLine, Scroll, Settings, Sun, TreePine, Trophy, Users, Zap } from 'lucide-react';
import ManualSearch from '../ManualSearch.jsx';
import { Button } from '../ui';
import { useEffect, useState } from 'react';
import { MANUAL_INTRO, MANUAL_RTL, MANUAL_SECTIONS, MANUAL_TITLE, manualLangFor } from '../lib/manualContent.js';
import { loadManualTranslation } from '../lib/manualTranslations.js';
import { MANUAL_HANS } from '../lib/manualHans.js';
import './manual.css';

const ICONS = { Compass, Headphones, Layers, Library, Map, PencilLine, Scroll, Settings, Sun, TreePine, Trophy, Users, Zap };

// **粗體** 和 `程式碼`。
function Rich({ text }) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((s, i) => {
    if (s.startsWith('**') && s.endsWith('**')) return <strong key={i}>{s.slice(2, -2)}</strong>;
    if (s.startsWith('`') && s.endsWith('`')) return <code key={i}>{s.slice(1, -1)}</code>;
    return s;
  });
}

export default function ManualPage({ t, manualBodyRef, scrollMenuTo, uiLang, onOpenFeedback }) {
  const lang = manualLangFor(uiLang);
  const translated = !['zh', 'hans', 'en'].includes(lang);
  // 其他語言的譯文（用到才下載）；還沒載入、或某一句沒有譯文時先顯示英文。
  const [loaded, setLoaded] = useState({ lang: '', data: null });
  useEffect(() => {
    let alive = true;
    if (translated) loadManualTranslation(lang).then((m) => { if (alive) setLoaded({ lang, data: m || {} }); });
    return () => { alive = false; };
  }, [lang, translated]);
  const tr = loaded.lang === lang ? loaded.data : null;
  const pick = (x) => {
    if (lang === 'zh') return x.zh;
    if (lang === 'hans') return MANUAL_HANS[x.zh] || x.zh;
    if (translated) return tr?.[x.en] || x.en;
    return x.en;
  };
  // 搜尋框和目錄的字：英文手冊用英文，其他用 App 的 t（跟著介面語言）。
  const tm = lang === 'en' ? (_zh, en) => en : t;
  // 截圖只有中文、英文兩套：中文介面看中文截圖，其他看英文的。
  const shotDir = lang === 'zh' || lang === 'hans' ? 'zh' : 'en';
  const htmlLang = lang === 'hans' ? 'zh-Hans' : lang === 'zh' ? 'zh-Hant' : lang;
  const alt = (b, name) => `${pick(b.caption || MANUAL_TITLE)} (${name})`;

  const block = (b, k) => {
    if (b.p) return <p key={k}><Rich text={pick(b.p)} /></p>;
    if (b.h3) return <h3 key={k}>{pick(b.h3)}</h3>;
    if (b.tip) return <div key={k} className="manual-tip"><Rich text={pick(b.tip)} /></div>;
    if (b.list) return <ul key={k}>{b.list.map((x, i) => <li key={i}><Rich text={pick(x)} /></li>)}</ul>;
    if (b.shots) {
      return (
        <figure key={k} className="manual-shots" data-testid="manual-shot">
          <div className="manual-shots__row">
            {b.shots.map((name) => (
              <img key={name} src={`/manual/shots/${shotDir}/${name}.jpg`} alt={alt(b, name)} width="390" height="844" loading="lazy" decoding="async" />
            ))}
          </div>
          {b.caption && <figcaption>{pick(b.caption)}</figcaption>}
        </figure>
      );
    }
    return null;
  };

  return (
    <div className="manual-page" data-testid="manual-page" lang={htmlLang} dir={MANUAL_RTL.includes(lang) ? 'rtl' : undefined}>
      <h1 className="manual-title"><CloudRain size={30} aria-hidden="true" /> {pick(MANUAL_TITLE)}</h1>
      <p className="manual-intro"><Rich text={pick(MANUAL_INTRO)} /></p>

      {/* lang 換了（或譯文載入完成）目錄才會重建 */}
      <ManualSearch t={tm} bodyRef={manualBodyRef} lang={translated && !tr ? `${lang}-loading` : lang} onJump={(el) => el && scrollMenuTo(el)} />
      <div ref={manualBodyRef} className="manual-body">
        {MANUAL_SECTIONS.flatMap((s) => {
          const Icon = ICONS[s.icon];
          return [
            <h2 key={s.id} id={s.id}>{Icon && <Icon size={22} aria-hidden="true" />} {pick(s.title)}</h2>,
            ...s.blocks.map((b, i) => block(b, `${s.id}-${i}`)),
          ];
        })}
      </div>
      {/* 手冊底部：找不到答案、遇到問題或想許願（瑞爸 2026-11-27） */}
      {onOpenFeedback && (
        <div className="manual-feedback" data-testid="manual-feedback">
          <p>{t('找不到答案、遇到問題，或希望多一個功能？', 'Can’t find an answer, hit a problem, or wish for a feature?')}</p>
          <Button variant="secondary" icon={<Bug size={18} />} onClick={onOpenFeedback}>{t('回報問題／許願', 'Report a problem / Make a wish')}</Button>
        </div>
      )}
    </div>
  );
}
