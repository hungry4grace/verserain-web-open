import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { PLAY_SPEED_OPTIONS } from '../lib/bible.js';
import { speedLabel } from '../lib/readAloudPrefs.js';
import './ReadAloudSettings.css';

const PANEL_GAP = 8;
const PANEL_MARGIN = 8;

// 朗讀設定 — the listening player's own speed control, so slowing down a hard
// verse needs no trip back to 播放方式. One chip in the bottom row opens a small
// panel; a speed tap applies at once and the panel stays open (the listener
// often steps 1× → 0.75× → 0.5×).
// 讀經文出處 is NOT here any more (v6.0.48): it sits at the bottom of 播放方式
// (PlayOrderModal), where people look for listening options.
// The panel is rendered through a portal INTO the player's overlay layer (the
// nearest ancestor matching `layerSelector`) and placed from the chip's
// on-screen rect: the bottom row wraps differently per language, so a chip
// that sits at the start of a line must not push its panel off the left edge.
// It cannot live under the chip itself (the action bar is transformed, so a
// fixed child would be positioned against the bar) and not on <body> either
// (the player overlay, z-index 2600, would cover it).
export default function ReadAloudSettings({
  speed = 1,
  onSpeedChange = null,
  t = (zh) => zh,
  layerSelector = '.continuous-rain-overlay',
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const rootRef = useRef(null);
  const chipRef = useRef(null);
  const panelRef = useRef(null);
  const panelId = useId();

  const place = useCallback(() => {
    const chip = chipRef.current;
    if (!chip) return;
    const rect = chip.getBoundingClientRect();
    const width = Math.min(340, Math.round(window.innerWidth * 0.92));
    const centred = Math.round(rect.left + rect.width / 2 - width / 2);
    const left = Math.max(PANEL_MARGIN, Math.min(centred, window.innerWidth - width - PANEL_MARGIN));
    setPos({ left, bottom: Math.round(window.innerHeight - rect.top + PANEL_GAP), width });
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    place();
    const onResize = () => place();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open, place]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      const inside = (ref) => !!ref.current && ref.current.contains(event.target);
      if (!inside(rootRef) && !inside(panelRef)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const toggle = () => {
    if (!open) place();
    setOpen((wasOpen) => !wasOpen);
  };

  const current = PLAY_SPEED_OPTIONS.includes(Number(speed)) ? Number(speed) : 1;
  const layer = rootRef.current?.closest(layerSelector);
  return (
    <span className="ra-settings" ref={rootRef}>
      <button
        ref={chipRef}
        type="button"
        className="ra-settings__chip"
        data-testid="ra-settings-open"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t('朗讀設定', 'Reading settings')}
        title={t('朗讀設定', 'Reading settings')}
        onClick={toggle}
      >
        {t('速度', 'Speed')} <b>{speedLabel(current)}</b>
      </button>
      {open && pos && createPortal(
        <div
          ref={panelRef}
          className="ra-settings__panel"
          id={panelId}
          role="group"
          aria-label={t('朗讀設定', 'Reading settings')}
          data-testid="ra-settings-panel"
          style={{ left: pos.left, bottom: pos.bottom, width: pos.width }}
        >
          <div className="ra-settings__head">
            <b>{t('朗讀設定', 'Reading settings')}</b>
            <button type="button" className="ra-settings__close" aria-label={t('關閉', 'Close')} onClick={() => setOpen(false)}>×</button>
          </div>
          <div className="ra-settings__label">{t('速度', 'Speed')}</div>
          <div className="ra-settings__opts" role="group" aria-label={t('速度', 'Speed')}>
            {PLAY_SPEED_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                className="ra-settings__opt"
                aria-pressed={option === current}
                data-testid={`ra-speed-${option}`}
                onClick={() => onSpeedChange?.(option)}
              >
                {speedLabel(option)}
              </button>
            ))}
          </div>
        </div>,
        layer || document.body,
      )}
    </span>
  );
}
