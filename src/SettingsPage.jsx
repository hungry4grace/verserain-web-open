// SettingsPage — every setting in one place (UI/UX 第 2 階段), opened from
// 我的 → 設定 (#settings). The UI language and the Bible version are two
// separate choices here; the header's version button still switches both
// together as before.
import { Bell } from 'lucide-react';
import { Button, ListGroup, ListRow } from './ui';

// Each UI language in its own script, so people can find theirs.
const UI_LANG_LABELS = {
  zh: '繁體中文', cuvs: '简体中文', en: 'English', fa: 'فارسی', ar: 'العربية', he: 'עברית',
  ja: '日本語', ko: '한국어', es: 'Español', tr: 'Türkçe', de: 'Deutsch', my: 'မြန်မာ',
  vi: 'Tiếng Việt', id: 'Bahasa Indonesia', ms: 'Bahasa Melayu', pt: 'Português', fr: 'Français',
  ru: 'Русский', hi: 'हिन्दी', km: 'ភាសាខ្មែរ',
};

const field = { display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', padding: 'var(--space-3) var(--space-4)', borderTop: '1px solid var(--color-border)' };
const selectStyle = {
  minHeight: 'var(--tap-min)', padding: '0 var(--space-3)', borderRadius: 'var(--radius-md)',
  border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-text)',
  fontSize: 'var(--fs-body)', fontFamily: 'var(--control-font-family)',
};
const hint = { color: 'var(--color-text-2)', fontSize: 'var(--fs-small)' };

function Field({ id, label, help, children }) {
  return (
    <div style={field}>
      <label htmlFor={id} style={{ fontWeight: 700 }}>{label}</label>
      {children}
      {help && <span style={hint}>{help}</span>}
    </div>
  );
}

export default function SettingsPage({
  t, uiLangs, uiLang, onUiLang,
  versions, version, onVersion,
  pushOn, onPush,
  parashaPush, onParashaPush,
  elderMode, onElderMode,
}) {
  return (
    <div data-testid="settings-page" style={{ maxWidth: 640, margin: '0 auto', padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)', color: 'var(--color-text)' }}>
      <h1 style={{ margin: 0, fontSize: 'var(--fs-display)' }}>{t('設定', 'Settings')}</h1>

      <ListGroup title={t('語言與經文', 'Language & Bible')}>
        <div style={{ ...field, borderTop: 'none' }}>
          <label htmlFor="set-ui-lang" style={{ fontWeight: 700 }}>{t('介面語言', 'App language')}</label>
          <select id="set-ui-lang" data-testid="settings-ui-lang" value={uiLang} onChange={(e) => onUiLang(e.target.value)} style={selectStyle}>
            {uiLangs.map((l) => <option key={l} value={l}>{UI_LANG_LABELS[l] || l}</option>)}
          </select>
          <span style={hint}>{t('按鈕和說明用的語言。登入後，你的其他裝置也會換成這個語言。', 'The language of buttons and help. When you are logged in, your other devices switch to it too.')}</span>
        </div>
        <Field id="set-version" label={t('聖經譯本', 'Bible version')} help={t('經文、遊戲和朗讀用的譯本；改這裡不會改介面語言。', 'Used for verses, games and reading aloud. Changing it here keeps your app language.')}>
          <select id="set-version" data-testid="settings-version" value={version} onChange={(e) => onVersion(e.target.value)} style={selectStyle}>
            {versions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        {/* 希臘文版本的出處（SBLGNT 的授權要求註明；版權聲明照原文用英文） */}
        {version === 'el' && (
          <span data-testid="settings-version-credit" style={hint}>
            Scripture quotations marked SBLGNT are from the SBL Greek New Testament. Copyright © 2010 Society of Biblical Literature and Logos Bible Software.
            {' '}Old Testament: H. B. Swete, The Old Testament in Greek according to the Septuagint (1909–1930), Greek Source Bible (CC0).
          </span>
        )}
      </ListGroup>

      <ListGroup title={t('通知', 'Notifications')}>
        <ListRow
          testId="settings-push"
          icon={<Bell size={24} />}
          iconColor="#0ea5e9"
          title={pushOn ? t('已開啟每日經文推播', 'Daily Verse Push: On') : t('開啟每日經文推播', 'Daily Verse Push')}
          desc={t('每天上午 7 點手機推播今日經文', "Get today's verse pushed at 7am")}
          onClick={onPush}
        />
        <div style={{ ...field, flexDirection: 'row', alignItems: 'center', gap: 'var(--space-3)' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700 }}>{t('本週妥拉推播', 'Weekly Parasha push')}</div>
            <div style={hint}>{t('每週日早上推播本週妥拉段落（需先開啟推播）。', "This week's Torah portion, Sunday mornings (requires push on).")}</div>
          </div>
          <Button
            variant={parashaPush ? 'primary' : 'secondary'}
            size="sm"
            role="switch"
            aria-checked={parashaPush}
            data-testid="settings-parasha-push"
            onClick={() => onParashaPush(!parashaPush)}
          >
            {parashaPush ? t('開', 'On') : t('關', 'Off')}
          </Button>
        </div>
      </ListGroup>

      <ListGroup title={t('顯示與效能', 'Display & performance')}>
        <div style={{ ...field, borderTop: 'none', flexDirection: 'row', alignItems: 'center', gap: 'var(--space-3)' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 700 }}>{t('長輩模式', 'Large-text mode')}</div>
            <div style={hint}>{t('字放大、按鈕變大、畫面比較安靜、朗讀慢一點。', 'Bigger text and buttons, a calmer screen and slower reading.')}</div>
          </div>
          <Button
            variant={elderMode ? 'primary' : 'secondary'}
            size="sm"
            role="switch"
            aria-checked={elderMode}
            data-testid="settings-elder"
            onClick={() => onElderMode(!elderMode)}
          >
            {elderMode ? t('開', 'On') : t('關', 'Off')}
          </Button>
        </div>
      </ListGroup>
    </div>
  );
}
