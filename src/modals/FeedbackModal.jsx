// 回報問題／許願（瑞爸 2026-11-27）：任何人（含訪客）都能送文字＋最多 3 張截圖。
// 送到 /api/feedback；每天一個 AI session 讀新的回饋、對照程式評估，開 GitHub Issue
// 給瑞爸決定（.claude/skills/feedback-triage）。入口：我的 → 回報問題／許願、使用手冊底部。
import { useEffect, useRef, useState } from 'react';
import { Bug, ImagePlus, Send, Sparkles, X } from 'lucide-react';
import { version as APP_VERSION } from '../../package.json';
import { Button, Modal, toast } from '../ui';
import { compressBackgroundImage } from '../setVoiceApi.js';
import {
  FEEDBACK_MAX_SHOTS, FEEDBACK_MAX_TEXT, FEEDBACK_MIN_TEXT, buildFeedbackPayload, feedbackDeviceId, feedbackErrorText,
} from '../lib/feedbackForm.js';
import './feedbackModal.css';

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const fr = new FileReader();
  fr.onload = () => resolve(String(fr.result));
  fr.onerror = reject;
  fr.readAsDataURL(blob);
});

export default function FeedbackModal({ t, open, onClose, contactDefault = '', playerName = '', personalCode = '', uiLang = '', version = '' }) {
  const [kind, setKind] = useState('bug');
  const [text, setText] = useState('');
  const [contact, setContact] = useState(contactDefault);
  const [shots, setShots] = useState([]); // dataURL[]
  const [adding, setAdding] = useState(false);
  const [sending, setSending] = useState(false);
  const fileRef = useRef(null);

  // 每次打開都從空白開始（聯絡 email 帶入登入的帳號）。
  useEffect(() => {
    if (!open) return;
    setKind('bug'); setText(''); setShots([]); setContact(contactDefault || '');
  }, [open, contactDefault]);

  const addFiles = async (files) => {
    const room = FEEDBACK_MAX_SHOTS - shots.length;
    const list = Array.from(files || []).filter((f) => f.type.startsWith('image/')).slice(0, room);
    if (!list.length) return;
    setAdding(true);
    try {
      const out = [];
      for (const f of list) {
        try {
          out.push(await blobToDataUrl(await compressBackgroundImage(f, { maxWidth: 1280, maxBytes: 380000 })));
        } catch {
          toast.error(t('這張圖片太大或無法讀取，請換一張', 'That image is too large or unreadable — please pick another'));
        }
      }
      setShots((prev) => [...prev, ...out].slice(0, FEEDBACK_MAX_SHOTS));
    } finally {
      setAdding(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const tooShort = text.trim().length < FEEDBACK_MIN_TEXT;
  const send = async () => {
    if (tooShort || sending) return;
    setSending(true);
    try {
      const payload = buildFeedbackPayload({
        kind, text, contact, shots,
        meta: {
          appVersion: APP_VERSION,
          playerName, personalCode, uiLang, version,
          page: `${window.location.pathname}${window.location.hash}`.slice(0, 120),
          userAgent: navigator.userAgent,
          viewport: `${window.innerWidth}x${window.innerHeight}`,
          deviceId: feedbackDeviceId(),
        },
      });
      const r = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.success) { toast.error(feedbackErrorText(data.error, t)); return; }
      toast.success(t('謝謝！我們收到了，會認真看每一則。', 'Thank you! We got it and read every one.'));
      onClose?.();
    } catch {
      toast.error(feedbackErrorText('', t));
    } finally {
      setSending(false);
    }
  };

  const footer = (
    <Button variant="primary" block icon={<Send size={18} />} loading={sending} disabled={tooShort || adding} onClick={send} data-testid="feedback-send">
      {t('送出', 'Send')}
    </Button>
  );

  return (
    <Modal open={open} title={t('回報問題／許願', 'Report a problem / Make a wish')} onClose={onClose} closeLabel={t('關閉', 'Close')} footer={footer} testId="feedback-modal">
      <div className="fb-form">
        <div className="fb-kinds" role="radiogroup" aria-label={t('類型', 'Type')}>
          <button type="button" role="radio" aria-checked={kind === 'bug'} className={`fb-kind${kind === 'bug' ? ' on' : ''}`} onClick={() => setKind('bug')} data-testid="feedback-kind-bug">
            <Bug size={18} aria-hidden="true" /> {t('回報問題', 'Report a problem')}
          </button>
          <button type="button" role="radio" aria-checked={kind === 'wish'} className={`fb-kind${kind === 'wish' ? ' on' : ''}`} onClick={() => setKind('wish')} data-testid="feedback-kind-wish">
            <Sparkles size={18} aria-hidden="true" /> {t('許願功能', 'Wish for a feature')}
          </button>
        </div>

        <label className="fb-label" htmlFor="fb-text">
          {kind === 'bug'
            ? t('發生了什麼？在哪個畫面、怎麼操作的？', 'What happened? On which screen, and what did you do?')
            : t('希望經文雨多一個什麼功能？', 'What would you like VerseRain to do?')}
        </label>
        <textarea
          id="fb-text" className="fb-text" rows={5} maxLength={FEEDBACK_MAX_TEXT} value={text}
          onChange={(e) => setText(e.target.value)} data-testid="feedback-text"
          placeholder={kind === 'bug'
            ? t('例如：在每週妥拉按「語言切換」後，聲音停了好幾秒才換…', 'e.g. After tapping Switch language in the Torah portion, the voice took several seconds to change…')
            : t('例如：希望可以設定每天提醒我聽經文…', 'e.g. A daily reminder to listen to a verse…')}
        />

        <div className="fb-label">{t('截圖（選填，最多 3 張）', 'Screenshots (optional, up to 3)')}</div>
        <div className="fb-shots">
          {shots.map((s, i) => (
            <div key={i} className="fb-shot" data-testid="feedback-shot">
              <img src={s} alt={t('截圖 {n}', 'Screenshot {n}').replace('{n}', String(i + 1))} />
              <button type="button" className="fb-shot-x" aria-label={t('拿掉這張截圖', 'Remove this screenshot')} onClick={() => setShots((prev) => prev.filter((_, j) => j !== i))}>
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
          {shots.length < FEEDBACK_MAX_SHOTS && (
            <button type="button" className="fb-add" onClick={() => fileRef.current?.click()} disabled={adding} data-testid="feedback-add-shot">
              <ImagePlus size={22} aria-hidden="true" />
              <span>{adding ? t('處理中…', 'Working…') : t('加截圖', 'Add')}</span>
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => addFiles(e.target.files)} data-testid="feedback-file" />
        </div>

        <label className="fb-label" htmlFor="fb-contact">{t('Email（選填，方便我們回覆你）', 'Email (optional, so we can reply)')}</label>
        <input id="fb-contact" className="fb-input" type="email" inputMode="email" autoComplete="email" value={contact} onChange={(e) => setContact(e.target.value)} data-testid="feedback-contact" />

        <p className="fb-note">
          {t('會一起送出：App 版本、目前的畫面、裝置與瀏覽器、介面語言，方便我們找出問題。', 'Sent along: app version, current screen, device and browser, and app language — so we can find the problem.')}
        </p>
      </div>
    </Modal>
  );
}
