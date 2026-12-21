// Moved out of App.jsx unchanged (UI/UX 第 4 階段).
import { ArrowRightLeft, CloudRain, MessageCircle, Mic, Pause, Play, Share2, Star, X, XCircle, Zap } from 'lucide-react';
import { pickableVersionOptions, clampPlaySpeed, DEFAULT_PLAY_FONT_CHOICE, DEFAULT_PLAY_INK_CHOICE, PLAY_INK_OPTIONS, areLikelyParallelVerseSets, fetchBibleVerseFromAPI, fetchPassageForVersion, fetchVerseFromBolls, fetchVerseFromGetBible, fetchVerseFromTaibible, findMatchingVerse, getCachedBibleVerse, getDailyVerseImageUrls, getEnglishReferenceFromKey, getSecondaryPhrasesForIndex, getStableNumber, getVoiceLangForVersion, isRtlVersion, isTextLikelyForVersion, pickRandomVerse, readHandOn, readReadHandChoice, setCachedBibleVerse } from '../lib/bible.js';
import { DAILY_RAIN_DROPS, RAIN_FONT_LEVELS } from './rainConstants';
import { PERSONAL_LOOSE_SET_ID, communityVoiceBucketsFor, isLegacyVoiceRefForLanguage, legacyVoiceBucketFor, voiceBucketFor } from '../lib/sets';
import { BGM_SILENT, PRESET_BGM, initAudio, isIOSDevice, normalizeAudioMime, normalizeBgmChoice, pickPresetBgmFile, resumeAudioAfterSpeech, startLoopingBgm } from '../lib/audio.js';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import VerseVoiceRecorder from '../VerseVoiceRecorder';
import StudentPracticeRecorder from '../game/StudentPracticeRecorder.jsx';
import { bakeBeautifiedBlob } from '../voiceBeautify';
import { getSetBackgroundUrl, getSetBackgroundVideoUrl } from '../setBackgrounds';
import { buildVoiceOptions, dedupeVoices, voiceFitsLang, voiceId, voiceMatchesSavedKey } from '../lib/voicePicker.js';
import { estimateSpeechDuration, getSpeechRateScale, speakTextTimed, stopSpeechIfActive } from '../lib/speech.js';
import { toSpeechText } from '../lib/speechText.js';
import { voicedFraction } from '../lib/readAlong.js';
import { createReadAlong } from '../lib/readAlongDom.js';
import { formatVerseReferenceForDisplay, formatVerseReferenceForSpeech, stripTopicPrefixLabel } from '../lib/verseDisplay.js';
import { getSetAssetDataUrl, setAssetFileUrl, setVoiceApi, uploadUserVerseVoice, userVoiceApi, voiceOwnerId } from '../setVoiceApi';
import { prefetchedRecording, prefetchRecording } from '../lib/recordingAudio.js';
import { normalizeVerseReferenceKey } from '../lib/verseRef.js';
import { completesPassage, looksCutShort, recordingReadsPassage } from '../lib/passageComplete.js';
import { stripHebrewVerseMarkers, stripLeadingVerseNumeral, stripBracketNotes, verseSpanFromKey } from '../lib/bibleTextMarkup.js';
import { isParashaSetId, parashaSetTitle } from '../lib/parasha.js';
import { splitVersePhrases } from '../lib/phraseSplitter.js';
import { annotationOf, baseLang } from '../lib/lang.js';
import Annotated from '../Annotated.jsx';
import { Button } from '../ui';
import { ANALYSIS_VERSION, analyzeAudioSrc, cacheAnalysis, cachedAnalysis, cleanVoiceAnalysis, forgetCachedAnalysis } from '../lib/voiceAnalysis.js';
import { loadChapterClips, loadVerseClips } from '../lib/narrationClips.js';
import { shouldAnnounceReference } from '../lib/readAloudPrefs.js';
import ReadAloudSettings from './ReadAloudSettings.jsx';
import { isBookSetId } from '../data/verseBooks.js';
import { alignReading, boundaryStrengths, estimateReading, phraseShowTime } from '../lib/voiceAlign.js';
// 聆聽: each phrase appears this long before it is read, so the listener can
// read along (and say it with the reader) instead of chasing the voice.
const READ_ALONG_LEAD_S = 1.0;

// How long playback waits for the "which verses have a recording" lists before
// giving up and reading with TTS.
//
// This is NOT the audio download — that has no cap, and never needed one. It is
// only the small JSON that says whether a recording exists at all. The decision
// is therefore: find out first, then wait for the audio as long as it takes.
//
// It used to be 3s, which is fine on wifi and wrong on a phone: the list hadn't
// landed yet, the verse looked like it had no recording, and the listener got
// TTS even though the creator's voice existed. Someone opening a shared listen
// link came specifically for that voice, so a few seconds of quiet is much
// cheaper than silently substituting the robot. The lists resolve on failure
// too, so a dead request still falls through immediately rather than burning
// the whole budget.
const VOICE_LIST_WAIT_MS = 12000;
// 從分享連結打開、或選了某位錄音者：使用者要的就是那個人聲，多等一點再退回電腦語音。
const VOICE_LIST_WAIT_SHARED_MS = 30000;

// Read when the app loads: a listening link rewrites the URL before the
// player opens, which would otherwise drop the flag.
const VOICE_DEBUG = (() => { try { return new URLSearchParams(window.location.search).get('voiceDebug') === '1'; } catch { return false; } })();

export function VerseSetContinuousRainPlayer({
  verseSet,
  topicSets = [],
  favoriteVerseSets = [],
  version,
  secondaryVerseSet = null,
  secondaryVersion = null,
  onSecondaryVersionChange = null,
  uiLang = 'zh',
  t,
  onStop,
  // X button only (user exit). The play-duration auto-stop keeps calling onStop,
  // so a timed session ending overnight doesn't navigate anywhere new.
  onExit = null,
  onListenLogged,
  playDurationMinutes = null,
  initialFontSizeLevel = DEFAULT_PLAY_FONT_CHOICE,
  initialInkColor = DEFAULT_PLAY_INK_CHOICE,
  // 小小手: the listener's choice ('1' | '0' | null = never chose) — see
  // readHandOn. Not passed (pages without the 播放方式 chooser) → the saved one.
  readHandChoice,
  playOnce = false,
  onComplete,
  label,
  showNav = true,
  startVerse = null,
  onPrevious = null,
  onNext = null,
  nextDisabled = false,
  prevDisabled = false,
  onChallengeVerse = null,
  onShareVerse = null,
  // 回報現在聽的是誰的聲音（currentTargetVoice 的結果），經文組頁、妥拉頁的分享連結會帶上它。
  onVoiceHeard = null,
  studentMode = false, // classroom child: hide share/favorite
  studentName = '', // classroom child: shown between ‹ › instead of the set picker
  studentAvatar = '',
  onSelectTopicSet = null,
  allSecondaryVerses = [],
  userEmail = '',
  playerName = '',
  onRequestLogin = null,
  onOpenVoiceComments = null,
  onVoiceRecorded = null,
  isFavoriteSet = false,
  onToggleFavoriteSet = null,
  onSelectDailyVerse = null,
  onSelectParasha = null,
  autoOpenPicker = false,
  onAutoPickerOpened = null,
  // 朗讀設定 (the player's own controls): the app's live speed with its setter,
  // and 「讀經文出處」. Without the prop the set's opening speed is used.
  playSpeed: liveSpeed = null,
  onPlaySpeedChange = null,
  readReference = true,
  // Returned from a challenge: mount held (no narration) and paused, showing the
  // verse we came back to. Playback starts when the listener taps Play or ‹ ›.
  startPaused = false
}) {
  const verses = useMemo(() => verseSet?.verses?.filter(Boolean) || [], [verseSet]);
  // Opened from a share link carrying vo= → play the sender's personal voice.
  // Scoped to this playback (rides on the set object), so a later non-shared
  // play naturally clears it. See the /lc → listenSet deep-link handler.
  const sharedVoiceOwner = verseSet?.sharedVoiceOwner || null;
  // vv= from the same link: the exact recording that was shared. Private
  // recordings are unlisted rather than locked, so quoting their voiceId is
  // what lets the recipient hear one the picker would never show them.
  const sharedVoiceId = verseSet?.sharedVoiceId || null;
  // Play-time voice source overrides (from the 播放方式 picker). forceTTS =
  // computer voice only (skip every recording); forceOwnerLayer = the set
  // author's recording only (ignore the listener's own personal voice). A
  // contributor pick instead rides sharedVoiceOwner above.
  const forceTTS = verseSet?.forceTTS || false;
  // 語速 (播放方式): scales the computer voice and recorded readings alike.
  const playSpeed = clampPlaySpeed(liveSpeed ?? verseSet?.speechRate);
  const playSpeedRef = useRef(playSpeed);
  playSpeedRef.current = playSpeed;
  // Read through a ref inside the async verse run (it started from an older render).
  const readReferenceRef = useRef(readReference);
  readReferenceRef.current = readReference;
  const forceOwnerLayer = verseSet?.forceOwnerLayer || false;
  // Single-verse card (opened via a row's 播放): ‹ › walk the source set but
  // clamp at the ends (no wrap), and a finished verse loops instead of moving
  // on — so the card stays put until the listener taps ‹ ›.
  const clampNav = verseSet?.clampNav || false;
  const loopCurrent = verseSet?.loopCurrent || false;
  const [currentVerse, setCurrentVerse] = useState(() => startVerse || pickRandomVerse(verses));

  // 創作者親聲朗讀 — recordings for this set, keyed by verse reference.
  // When present for the current verse, the creator's audio replaces TTS
  // and the phrase blocks advance proportionally to the recording length.
  // voiceSetId lets synthetic single-verse wrappers point back at the real
  // originating set where the recordings actually live. Sets shared by every
  // reading language (parasha, rain-verses) keep each language's recordings
  // apart — see voiceBucketFor — so a Chinese reading never plays over English.
  const sourceSetId = verseSet?.voiceSetId || verseSet?.id || null;
  const voiceSetId = voiceBucketFor(sourceSetId, version, verseSet?.language);
  // Where MY personal recordings live. Real curated sets (topic slugs like
  // "gospel-of-john", random-base36 custom ids) use their own bucket. Ephemeral
  // wrappers — no id, or a synthetic `single-<ref>` / `daily-<date>` — aren't
  // real collections, so their recordings go to one shared personal "loose"
  // bucket, keyed by reference. That keeps the record button always present and
  // lets a loose recording surface wherever the verse reappears. Always truthy.
  const isEphemeralSetId = (id) => !id || /^(single|daily)-/.test(String(id));
  const looseVoiceSetId = voiceBucketFor(PERSONAL_LOOSE_SET_ID, version);
  const personalVoiceSetId = isEphemeralSetId(sourceSetId) ? looseVoiceSetId : voiceSetId;
  // Untagged buckets this reader's older recordings may still sit in.
  const legacyLooseVoiceSetId = legacyVoiceBucketFor(PERSONAL_LOOSE_SET_ID, version);
  const legacyPersonalVoiceSetId = isEphemeralSetId(sourceSetId) ? null : legacyVoiceBucketFor(sourceSetId, version, verseSet?.language);
  // 大眾親聲 — 今天的經文（daily-<date>）這類臨時清單沒有作者層，所有人的公開錄音
  // 都住在大眾 bucket（依朗讀語言分開）。communityVoicesRef = 每一節「最新的公開
  // 人聲」，讓任何人的錄音（不只自己、不只分享連結）都播得出來。
  const communityVoiceBuckets = communityVoiceBucketsFor(sourceSetId, version);
  const communityVoicesRef = useRef({});
  const verseVoicesRef = useRef({});
  // 最新公開人聲 — the newest public recording per verse across the author AND
  // every contributor (from /sets/voice-latest). When there's no personal/shared
  // override, the player defaults to this real voice instead of TTS whenever
  // anyone has recorded the verse — not just when the set author did. Each entry
  // is tagged voiceBucket=voiceSetId (both layers' audio lives in that store).
  const latestVoicesRef = useRef({});
  // Resolves once the voices list has loaded — playVerse awaits this (with
  // a cap) so the FIRST verse doesn't race the fetch on slow mobile
  // networks and wrongly fall back to TTS.
  const verseVoicesReadyRef = useRef(Promise.resolve());
  const creatorAudioRef = useRef(null);
  // 朗讀設定 changed the speed while a recording is playing: apply it to the
  // one persistent audio element right away (pitch is kept). A new src sets
  // both rates again on its own.
  useEffect(() => {
    const audio = creatorAudioRef.current;
    if (!audio) return;
    try { audio.defaultPlaybackRate = playSpeed; audio.playbackRate = playSpeed; audio.preservesPitch = true; } catch { /* old browser: normal speed */ }
  }, [playSpeed]);
  // ?voiceDebug=1 — show how the recording was lined up with the phrases.
  const voiceDebug = VOICE_DEBUG;
  const [voiceDebugInfo, setVoiceDebugInfo] = useState(null);
  const [voiceDebugCopied, setVoiceDebugCopied] = useState(false);
  const voiceDebugActionsRef = useRef(null);
  // True while a voice recording is paused mid-playback (Pause button), so
  // Resume continues from the same position instead of replaying the verse.
  const pausedRecordingRef = useRef(false);
  const voiceAudioCacheRef = useRef(new globalThis.Map()); // voiceId → data URL
  // Streaming recordings as files (/sets/voice-file); off for the session
  // after one fails, so a server without that route costs one retry only.
  const streamVoiceFilesRef = useRef(true);
  const [creatorVoiceName, setCreatorVoiceName] = useState('');
  // 換聲音 — a runtime voice override the listener can switch mid-playback via
  // the reader selector. null = follow the set's configured behavior. Otherwise
  // { type:'tts'|'owner'|'personal', ownerId?, recordedBy?, voices? }.
  // The 播放方式 picker's 作者 choice starts out as this same switch, so it
  // plays the author's layer only — the default order would put the newest
  // public recording (any contributor) first.
  const manualVoiceRef = useRef(forceOwnerLayer ? { type: 'owner' } : null);
  // Another set, or a new 播放方式 choice, starts from its own pick.
  useEffect(() => {
    manualVoiceRef.current = forceOwnerLayer ? { type: 'owner' } : null;
  }, [sourceSetId, forceOwnerLayer]);
  const [activeVoiceLabel, setActiveVoiceLabel] = useState(''); // shown in the selector
  const [voiceMenu, setVoiceMenu] = useState(null);   // { options } while the switch menu is open
  const [voiceMenuLoading, setVoiceMenuLoading] = useState(false);
  // Shown while we're finding out whether this verse has a recording, and then
  // while its audio downloads. Without it a slow connection is just silence and
  // the listener has no idea anything is coming.
  const [voiceLoading, setVoiceLoading] = useState(false);
  useEffect(() => {
    let cancelled = false;
    verseVoicesRef.current = {};
    latestVoicesRef.current = {};
    communityVoicesRef.current = {};
    if (!voiceSetId) { verseVoicesReadyRef.current = Promise.resolve(); return undefined; }
    const ownerJob = setVoiceApi.getAll(voiceSetId)
      .then(res => { if (!cancelled) verseVoicesRef.current = res?.voices || {}; })
      .catch(() => { /* no recordings — TTS as usual */ })
      // 經文書: verses with no recording of their own play their stretch of
      // the chapter's whole recording (Melody's psalms), as the author layer.
      .then(() => loadChapterClips({ setId: sourceSetId, verses: verseSet?.verses, version, getVoices: (b) => setVoiceApi.getAll(b) }))
      .then(clips => { if (!cancelled && clips) verseVoicesRef.current = { ...clips, ...verseVoicesRef.current }; })
      .catch(() => { /* no clips — as before */ });
    // Newest public human voice per verse (author + all contributors). Tag each
    // with the bucket its audio lives in so playCreatorRecording fetches it.
    const latestJob = setVoiceApi.getLatest(voiceSetId)
      .then(res => {
        if (cancelled) return;
        const map = res?.latest || {};
        for (const ref of Object.keys(map)) map[ref] = { ...map[ref], voiceBucket: voiceSetId };
        latestVoicesRef.current = map;
      })
      .catch(() => { /* fall back to the author layer / TTS */ });
    // 大眾層 — 臨時清單（今天的經文）改讀大眾 bucket 的最新公開人聲：任何一位
    // 公開錄音的人（不只自己的、也不只分享連結帶來的）都能被聽到。
    const communityJob = (async () => {
      const out = {};
      for (const bucket of communityVoiceBuckets) {
        const res = await setVoiceApi.getLatest(bucket).catch(() => null);
        const map = res?.latest || {};
        for (const [ref, meta] of Object.entries(map)) {
          if (!out[ref] && meta?.voiceId) out[ref] = { ...meta, voiceBucket: bucket };
        }
      }
      if (!cancelled) communityVoicesRef.current = out;
    })();
    verseVoicesReadyRef.current = Promise.all([ownerJob, latestJob, communityJob]);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceSetId, communityVoiceBuckets.join('|')]);

  // 語言切換後的錄音（瑞爸 2026-11-29 使用者回報：繁中＋ESV 的每週妥拉切到 ESV 只有
  // 電腦語音、選不到 Melody）。依朗讀語言分開的 bucket（妥拉、經文雨…）在第二語言
  // 有自己的 bucket（例如 parasha-<key>-full@esv）——切過去時就讀那裡的錄音。
  // 一般經文組不分語言（同一個 bucket 是第一語言的錄音）→ 不適用，照舊電腦語音。
  const swapVoiceSetIdRaw = secondaryVersion ? voiceBucketFor(sourceSetId, secondaryVersion, verseSet?.language) : null;
  const swapVoiceSetId = swapVoiceSetIdRaw && swapVoiceSetIdRaw !== voiceSetId ? swapVoiceSetIdRaw : null;
  const swapAuthorVoicesRef = useRef({});
  const swapLatestVoicesRef = useRef({});
  const swapVoicesReadyRef = useRef(Promise.resolve());
  // 第二語言的「切換聲音」選擇；null = 最新公開人聲 › 作者 › 電腦語音。
  const swapManualRef = useRef(null);
  useEffect(() => {
    let cancelled = false;
    swapAuthorVoicesRef.current = {};
    swapLatestVoicesRef.current = {};
    swapManualRef.current = null;
    if (!swapVoiceSetId) { swapVoicesReadyRef.current = Promise.resolve(); return undefined; }
    const tag = (map) => {
      const out = {};
      for (const [ref, meta] of Object.entries(map || {})) out[ref] = { ...meta, voiceBucket: swapVoiceSetId };
      return out;
    };
    swapVoicesReadyRef.current = Promise.all([
      setVoiceApi.getAll(swapVoiceSetId).then((res) => { if (!cancelled) swapAuthorVoicesRef.current = tag(res?.voices); }).catch(() => {}),
      setVoiceApi.getLatest(swapVoiceSetId).then((res) => { if (!cancelled) swapLatestVoicesRef.current = tag(res?.latest); }).catch(() => {}),
    ]);
    return () => { cancelled = true; };
  }, [swapVoiceSetId]);

  // 經文書朗讀（Melody 的 ESV 詩篇／箴言／雅歌）——瑞爸 2026-12-01：今天的經文是
  // 詩篇、第二語言 ESV，切過去卻只有電腦語音、選不到 Melody。她的錄音是整章一檔，
  // 只掛在經文書的章節上；這裡替「任何地方」遇到的那幾節切出同一段錄音：
  // 第一語言＝今天的經文／單節卡（臨時清單，本來就沒有作者層）；第二語言＝語言切換。
  // 一律排在真人錄音之後、電腦語音之前，也列進「切換聲音」選單。
  const narrationKeyOf = (list) => (list || []).map(v => v?.reference || '').join('|');
  const narrationVersesKey = narrationKeyOf(verses);
  const narrationVoicesRef = useRef({});
  const narrationReadyRef = useRef(Promise.resolve());
  const swapNarrationVoicesRef = useRef({});
  const swapNarrationReadyRef = useRef(Promise.resolve());
  // 第二語言那組經文（例如 gospel-of-john-esv）上的錄音：作者錄的或最新公開的，
  // 依出處對到這一組的經文（「約翰福音 3:16」↔「John 3:16」）。
  const pairedSetId = (!studentMode && secondaryVersion && secondaryVerseSet?.id && !isEphemeralSetId(secondaryVerseSet.id) && !/^daily-/.test(String(secondaryVerseSet.id)))
    ? voiceBucketFor(secondaryVerseSet.id, secondaryVersion, secondaryVerseSet?.language) : null;
  const pairedBucket = pairedSetId && pairedSetId !== voiceSetId && pairedSetId !== swapVoiceSetId ? pairedSetId : null;
  const pairedVoicesRef = useRef({});
  const pairedReadyRef = useRef(Promise.resolve());
  useEffect(() => {
    let cancelled = false;
    pairedVoicesRef.current = {};
    if (!pairedBucket) { pairedReadyRef.current = Promise.resolve(); return undefined; }
    pairedReadyRef.current = setVoiceApi.getLatest(pairedBucket).then((res) => {
      if (cancelled) return;
      const byKey = new Map();
      for (const [ref, meta] of Object.entries(res?.latest || {})) {
        const key = normalizeVerseReferenceKey(ref);
        if (key && meta?.voiceId) byKey.set(key, { ...meta, byOwnerId: meta.ownerId || null, voiceBucket: pairedBucket });
      }
      const out = {};
      for (const v of verses) {
        const rec = byKey.get(normalizeVerseReferenceKey(v?.reference || ''));
        if (rec) out[v.reference] = rec;
      }
      pairedVoicesRef.current = out;
    }).catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pairedBucket, narrationVersesKey]);
  useEffect(() => {
    let cancelled = false;
    narrationVoicesRef.current = {};
    swapNarrationVoicesRef.current = {};
    const load = (v, ref) => loadVerseClips({ verses, version: v, getVoices: (b) => setVoiceApi.getAll(b) })
      .then((out) => { if (!cancelled) ref.current = out || {}; })
      .catch(() => { /* no clips — computer voice as before */ });
    // Book chapter sets (經文書) carry the official ESV/和合本 text, so Melody's
    // section-recorded Torah readings (SECTION_NARRATIONS) reach their verses too —
    // not only today's verse and single cards. 和合本 sets have no section catalogue.
    const officialChapterSet = isBookSetId(sourceSetId);
    narrationReadyRef.current = (!studentMode && (isEphemeralSetId(sourceSetId) || officialChapterSet)) ? load(version, narrationVoicesRef) : Promise.resolve();
    swapNarrationReadyRef.current = (!studentMode && secondaryVersion) ? load(secondaryVersion, swapNarrationVoicesRef) : Promise.resolve();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [narrationVersesKey, version, secondaryVersion, sourceSetId, studentMode]);

  // 個人親聲朗讀 (personal voice) — a per-listener layer that overrides the
  // set owner's recording. personalVoicesRef = MY recordings (badge/delete);
  // overrideVoicesRef = whichever voice wins playback: a share's sender voice
  // (sharedVoiceOwner) if opened from a link, else my own. Priority in
  // playVerse: override › owner (verseVoicesRef) › TTS.
  const personalVoicesRef = useRef({});
  const overrideVoicesRef = useRef({});
  const forceTTSRef = useRef(false); // picker chose 電腦語音 → skip all recordings
  const personalVoicesReadyRef = useRef(Promise.resolve());
  const myOwnerIdRef = useRef(null);
  const [voiceRecTarget, setVoiceRecTarget] = useState(null);
  const [practiceOpen, setPracticeOpen] = useState(false); // { reference, text }
  const [personalBusy, setPersonalBusy] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState({}); // reference → 'processing' | 'error'
  const uploadPromisesRef = useRef({});               // reference → in-flight upload Promise
  const [shareBusy, setShareBusy] = useState(false);
  const [, setPersonalVoiceVersion] = useState(0);
  const bumpPersonalVoices = () => setPersonalVoiceVersion(v => v + 1);
  useEffect(() => {
    let cancelled = false;
    personalVoicesRef.current = {};
    overrideVoicesRef.current = {};
    forceTTSRef.current = forceTTS;
    myOwnerIdRef.current = null;
    // Cross-context merge: inside a real set, also surface any recording the
    // user made on this verse as a LOOSE verse (random/search/single). The set's
    // own bucket wins per-reference. Each recording is tagged with the bucket
    // its audio actually lives in, so playback fetches from the right place.
    // Older, untagged buckets go first so a newer reading in this language wins.
    const buckets = [legacyLooseVoiceSetId, looseVoiceSetId];
    if (personalVoiceSetId !== looseVoiceSetId) buckets.push(legacyPersonalVoiceSetId, personalVoiceSetId); // loose first, real set overwrites
    const legacy = new Set([legacyLooseVoiceSetId, legacyPersonalVoiceSetId].filter(Boolean));
    // The server hides an owner's private recordings from everyone else, so
    // say who's asking: `email` when loading my own (otherwise I'd lose my own
    // unshared readings), and the share link's voiceId when loading someone
    // else's — that one id is what makes a private recording playable for the
    // person it was handed to, without listing it for anyone else.
    const loadMerged = async (owner, { own = false } = {}) => {
      const out = {};
      const auth = own ? { email: userEmail } : (sharedVoiceId ? { unlisted: sharedVoiceId } : undefined);
      // A link naming one exact recording (vv=) still finds it if it was made
      // before recordings were tagged by language and sits in the plain bucket.
      if (!own && sharedVoiceId && sourceSetId && voiceSetId && voiceSetId !== sourceSetId) {
        const res = await userVoiceApi.getAll(sourceSetId, owner, auth).catch(() => null);
        for (const [ref, meta] of Object.entries(res?.voices || {})) {
          if (meta?.voiceId === sharedVoiceId) out[ref] = { ...meta, voiceBucket: sourceSetId };
        }
      }
      // 各 bucket 同時要（網路慢時不再一個等一個，瑞爸 2026-11-27），再照原本順序合併。
      const results = await Promise.all(buckets.map((bucket) => (bucket
        ? userVoiceApi.getAll(bucket, owner, auth).catch(() => null)
        : Promise.resolve(null))));
      buckets.forEach((bucket, i) => {
        const res = results[i];
        if (!bucket || !res?.voices) return;
        for (const [ref, meta] of Object.entries(res.voices)) {
          if (legacy.has(bucket) && !isLegacyVoiceRefForLanguage(ref)) continue;
          out[ref] = { ...meta, voiceBucket: bucket };
        }
      });
      return out;
    };
    personalVoicesReadyRef.current = (async () => {
      try {
        const mine = userEmail ? await voiceOwnerId(userEmail) : null;
        if (cancelled) return;
        myOwnerIdRef.current = mine;
        // 分享者的錄音和自己的錄音同時抓。
        const sharedOwner = !forceTTS && !forceOwnerLayer && sharedVoiceOwner && sharedVoiceOwner !== mine ? sharedVoiceOwner : null;
        const sharedJob = sharedOwner ? loadMerged(sharedOwner, { own: false }) : null;
        if (mine) {
          const merged = await loadMerged(mine, { own: true });
          if (!cancelled) personalVoicesRef.current = merged; // keep for badges
        }
        // Picker forced 電腦語音 or 作者錄音 → leave override empty: forceTTS is
        // honored at the decision point (skips the owner layer too); forceOwnerLayer
        // simply lets the owner layer (verseVoicesRef) win over the listener's own.
        if (forceTTS || forceOwnerLayer) {
          overrideVoicesRef.current = {};
        } else {
          // A shared link's / picked contributor's voice wins over the viewer's own.
          const activeOwner = sharedVoiceOwner || mine;
          if (activeOwner && activeOwner === mine) {
            overrideVoicesRef.current = personalVoicesRef.current;
          } else if (activeOwner) {
            const merged = await (sharedJob || loadMerged(activeOwner, { own: false }));
            if (!cancelled) overrideVoicesRef.current = merged;
          }
        }
      } catch { /* personal voice is optional */ }
      if (!cancelled) bumpPersonalVoices();
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personalVoiceSetId, looseVoiceSetId, userEmail, sharedVoiceOwner, sharedVoiceId, forceTTS, forceOwnerLayer]);

  // Record / re-record my voice for the current verse, then refresh caches.
  const recordedByName = playerName || (userEmail || '').split('@')[0] || 'Anonymous';
  // Per-reference save generation. Bake + upload run in the BACKGROUND (so the
  // user can move straight on), which means re-recording the SAME verse fires a
  // new upload before the previous one has finished. Without ordering, whichever
  // upload's register call happened to land LAST would win — so an earlier take
  // could silently overwrite a later one, and the recorder would keep playing
  // the first take no matter how many times you re-recorded ("重錄了還是聽到第一次").
  // We stamp each save with a monotonic seq per reference, chain saves of the
  // same verse so their registers land in recording order, and drop any take a
  // newer one has already superseded. Different verses still upload concurrently.
  const saveSeqRef = useRef({}); // reference → latest issued seq
  const saveMyVoice = ({ blob, mime, dur, beautify, public: isPublic = true }) => {
    if (!userEmail) return;
    const ref = voiceRecTarget?.reference || currentVerse.reference;
    const seq = (saveSeqRef.current[ref] || 0) + 1;
    saveSeqRef.current[ref] = seq;
    const isLatest = () => saveSeqRef.current[ref] === seq;
    // The promise is tracked so a share of this verse can await it (otherwise
    // the link would go out before the recording lands on the server).
    const prevJob = uploadPromisesRef.current[ref];
    setVoiceStatus(prev => ({ ...prev, [ref]: 'processing' }));
    const job = (async () => {
      // Wait for any in-flight save of THIS verse so registers land in the order
      // the takes were made — the last take must win on the server, not just in
      // memory. (Only same-verse re-records serialize; other verses are unaffected.)
      if (prevJob) { try { await prevJob; } catch { /* prior take failed — still record this one */ } }
      // A newer take was started while we waited → this one is already stale.
      if (!isLatest()) return null;
      const finalBlob = beautify ? await bakeBeautifiedBlob(blob, mime) : blob;
      if (!isLatest()) return null; // superseded during the bake
      const uploaded = await uploadUserVerseVoice({ email: userEmail, setId: personalVoiceSetId, reference: ref, blob: finalBlob, mime, dur, recordedBy: recordedByName, public: isPublic });
      // Superseded while uploading → don't touch the caches, so the newer take's
      // recording is what plays back.
      if (!isLatest()) return null;
      // Tag with the bucket it was stored under so playback/delete resolve it
      // even when this recording later surfaces in a different context.
      const meta = { ...uploaded, voiceBucket: personalVoiceSetId };
      personalVoicesRef.current = { ...personalVoicesRef.current, [ref]: meta };
      // When I'm listening to my own voice (no foreign share), my new take
      // becomes the active override immediately.
      if (!sharedVoiceOwner || sharedVoiceOwner === myOwnerIdRef.current) {
        overrideVoicesRef.current = { ...overrideVoicesRef.current, [ref]: meta };
      }
      voiceAudioCacheRef.current.delete(meta.voiceId);
      return meta;
    })();
    uploadPromisesRef.current[ref] = job;
    job.then(() => {
      // Only the latest take clears the spinner / signals completion; a
      // superseded take resolving must not pull the UI out from under the take
      // that replaced it.
      if (!isLatest()) return;
      setVoiceStatus(prev => { const n = { ...prev }; delete n[ref]; return n; });
      bumpPersonalVoices();
      // Tell the parent a recording landed, so the set-detail ⭐ refreshes
      // without a manual page reload when the listener returns to the list.
      onVoiceRecorded?.();
    }).catch((e) => {
      console.error('personal voice upload failed', e);
      if (isLatest()) setVoiceStatus(prev => ({ ...prev, [ref]: 'error' }));
    }).finally(() => {
      if (uploadPromisesRef.current[ref] === job) delete uploadPromisesRef.current[ref];
    });
  };
  const deleteMyVoice = async (ref) => {
    if (!userEmail || !ref) return;
    setPersonalBusy(true);
    try {
      // Delete from the bucket the recording actually lives in — a loose
      // recording surfaced inside a real set still belongs to the loose bucket.
      const bucket = personalVoicesRef.current?.[ref]?.voiceBucket || personalVoiceSetId;
      await userVoiceApi.remove(userEmail, bucket, ref);
      const nextPersonal = { ...personalVoicesRef.current }; delete nextPersonal[ref];
      personalVoicesRef.current = nextPersonal;
      if (!sharedVoiceOwner || sharedVoiceOwner === myOwnerIdRef.current) {
        const nextOverride = { ...overrideVoicesRef.current }; delete nextOverride[ref];
        overrideVoicesRef.current = nextOverride;
      }
      bumpPersonalVoices();
      // Same reason saving does this: the set-detail list caches which verses
      // have recordings, so without it a deleted recording keeps its ⭐ and its
      // 🎙️ badge until a full page reload.
      onVoiceRecorded?.();
    } catch (e) {
      console.error('personal voice delete failed', e);
    }
    setPersonalBusy(false);
  };
  // Flip my own recording on this verse between listed (public) and unlisted.
  const toggleMyVoicePublic = async (ref) => {
    if (!userEmail || !ref) return;
    const rec = personalVoicesRef.current?.[ref];
    if (!rec) return;
    const next = rec.public === false; // currently private → make it public
    setPersonalBusy(true);
    try {
      const bucket = rec.voiceBucket || personalVoiceSetId;
      await userVoiceApi.setVisibility(userEmail, bucket, ref, next);
      personalVoicesRef.current = { ...personalVoicesRef.current, [ref]: { ...rec, public: next } };
      if (!sharedVoiceOwner || sharedVoiceOwner === myOwnerIdRef.current) {
        const over = overrideVoicesRef.current?.[ref];
        if (over) overrideVoicesRef.current = { ...overrideVoicesRef.current, [ref]: { ...over, public: next } };
      }
      bumpPersonalVoices();
      // Others' view of this set changed (the ⭐ and the picker), so let the
      // set-detail list refetch when the listener goes back to it.
      onVoiceRecorded?.();
    } catch (e) {
      console.error('personal voice visibility toggle failed', e);
    }
    setPersonalBusy(false);
  };
  const myVoiceForCurrent = personalVoicesRef.current?.[currentVerse.reference] || null;

  // ── 換聲音 / 留言 (reader selector) ─────────────────────────────────
  // Gather the recordings available for the CURRENT verse, for the switch menu.
  const gatherCurrentVoiceOptions = async () => {
    const ref = currentVerse.reference;
    const opts = [];
    // 語言切換中：列第二語言 bucket 的錄音（作者＋每位錄過這節的人）。
    // 整章／整段朗讀切出的這一段（Melody 的 ESV）——別人沒錄這節時也能選她；
    // 同一個人已經列了（例如妥拉那組本來就是她錄的）就不重複。
    const addNarration = (map) => {
      const rec = map?.[ref];
      if (rec?.voiceId && !opts.some(o => o.ownerId && o.ownerId === rec.byOwnerId)) opts.push({ type: 'narration', ownerId: rec.byOwnerId || null, recordedBy: rec.recordedBy || '' });
    };
    if (swappedRef.current) {
      const paired = pairedVoicesRef.current?.[ref];
      const addPaired = () => {
        if (paired?.voiceId && !opts.some(o => o.ownerId && o.ownerId === paired.byOwnerId)) opts.push({ type: 'paired', ownerId: paired.byOwnerId || null, recordedBy: paired.recordedBy || '' });
      };
      if (!swapVoiceSetId) { addPaired(); addNarration(swapNarrationVoicesRef.current); return opts; }
      const ownerRec = swapAuthorVoicesRef.current?.[ref];
      if (ownerRec?.voiceId) opts.push({ type: 'owner', ownerId: ownerRec.byOwnerId || null, recordedBy: ownerRec.recordedBy || '' });
      try {
        const cres = await userVoiceApi.getContributors(swapVoiceSetId).catch(() => null);
        const mineId = myOwnerIdRef.current;
        for (const c of cres?.contributors || []) {
          if (ownerRec?.voiceId && ownerRec.byOwnerId && c.ownerId === ownerRec.byOwnerId) continue; // 作者已經列了
          const vres = await userVoiceApi.getAll(swapVoiceSetId, c.ownerId).catch(() => null);
          const rec = vres?.voices?.[ref];
          if (rec?.voiceId) opts.push({ type: 'personal', ownerId: c.ownerId, recordedBy: c.recordedBy || rec.recordedBy || '', mine: !!(mineId && c.ownerId === mineId) });
        }
      } catch { /* best-effort */ }
      addPaired();
      addNarration(swapNarrationVoicesRef.current);
      return opts;
    }
    const ownerRec = verseVoicesRef.current?.[ref];
    if (ownerRec?.voiceId) opts.push({ type: 'owner', ownerId: ownerRec.byOwnerId || null, recordedBy: ownerRec.recordedBy || '' });
    try {
      const cres = voiceSetId ? await userVoiceApi.getContributors(voiceSetId).catch(() => null) : null;
      const contributors = cres?.contributors || [];
      const mineId = myOwnerIdRef.current;
      for (const c of contributors) {
        const vres = await userVoiceApi.getAll(voiceSetId, c.ownerId).catch(() => null);
        const rec = vres?.voices?.[ref];
        if (rec?.voiceId) opts.push({ type: 'personal', ownerId: c.ownerId, recordedBy: c.recordedBy || rec.recordedBy || '', mine: !!(mineId && c.ownerId === mineId) });
      }
    } catch { /* best-effort */ }
    // 大眾層（今天的經文等臨時清單）：把大眾 bucket 裡錄過這一節的人都列出來，
    // 讓「換聲音」選單也能選任何一位公開錄音的人。
    for (const bucket of communityVoiceBuckets) {
      try {
        const cres = await userVoiceApi.getContributors(bucket).catch(() => null);
        const mineId = myOwnerIdRef.current;
        for (const c of cres?.contributors || []) {
          if (opts.some(o => o.type === 'personal' && o.ownerId === c.ownerId)) continue;
          const vres = await userVoiceApi.getAll(bucket, c.ownerId).catch(() => null);
          const rec = vres?.voices?.[ref];
          if (rec?.voiceId) opts.push({ type: 'personal', ownerId: c.ownerId, recordedBy: c.recordedBy || rec.recordedBy || '', mine: !!(mineId && c.ownerId === mineId), bucket });
        }
      } catch { /* best-effort */ }
    }
    addNarration(narrationVoicesRef.current);
    return opts;
  };
  const openVoiceSwitchMenu = async () => {
    if (!voiceSetId) return;
    setVoiceMenuLoading(true);
    setVoiceMenu({ options: [] });
    const opts = await gatherCurrentVoiceOptions();
    setVoiceMenu({ options: opts });
    setVoiceMenuLoading(false);
  };
  const applyVoiceChoice = async (choice) => {
    setVoiceMenu(null);
    if (swappedRef.current) {
      if (choice.type === 'personal' && swapVoiceSetId) {
        const res = await userVoiceApi.getAll(swapVoiceSetId, choice.ownerId).catch(() => null);
        const voices = {};
        for (const [r, meta] of Object.entries(res?.voices || {})) voices[r] = { ...meta, voiceBucket: swapVoiceSetId };
        swapManualRef.current = { type: 'personal', ownerId: choice.ownerId, recordedBy: choice.recordedBy, voices };
      } else {
        swapManualRef.current = { type: choice.type, ownerId: choice.ownerId, recordedBy: choice.recordedBy };
      }
      resumeFromPhraseRef.current = 0;
      setPlayKey(k => k + 1);
      return;
    }
    if (choice.type === 'narration') {
      manualVoiceRef.current = { type: 'narration', ownerId: choice.ownerId, recordedBy: choice.recordedBy };
    } else if (choice.type === 'tts') {
      manualVoiceRef.current = { type: 'tts' };
    } else if (choice.type === 'silent') {
      // 無聲音 — no TTS and no recordings; blocks still appear (paced by the
      // usual per-phrase timing) while only the background music plays.
      manualVoiceRef.current = { type: 'silent' };
    } else if (choice.type === 'owner') {
      manualVoiceRef.current = { type: 'owner', ownerId: choice.ownerId, recordedBy: choice.recordedBy };
    } else {
      // Load that contributor's recordings for the whole set so subsequent
      // verses use them too; verses they didn't record fall back to TTS.
      // 臨時清單（今天的經文）的錄音住在大眾 bucket — 兩層都撈，新的優先。
      let voices = {};
      for (const bucket of [...communityVoiceBuckets, voiceSetId].filter(Boolean)) {
        try {
          const res = await userVoiceApi.getAll(bucket, choice.ownerId);
          const vs = res?.voices || {};
          const isLegacy = bucket !== voiceSetId && communityVoiceBuckets.indexOf(bucket) > 0;
          for (const [r, meta] of Object.entries(vs)) {
            if (isLegacy && !isLegacyVoiceRefForLanguage(r)) continue;
            if (!voices[r]) voices[r] = { ...meta, voiceBucket: bucket };
          }
        } catch { /* keep what we have */ }
      }
      manualVoiceRef.current = { type: 'personal', ownerId: choice.ownerId, recordedBy: choice.recordedBy, voices };
    }
    // Replay the current verse immediately with the newly-chosen voice.
    resumeFromPhraseRef.current = 0;
    setPlayKey(k => k + 1);
  };
  // The ownerId of the recording currently targeted — for comments AND for the
  // share button (so a link carries the exact voice the sharer is hearing). Must
  // mirror playVerse's default priority: my/shared override › newest public human
  // (latestVoicesRef) › author layer › TTS (null). A live manual switch wins.
  // Returns { ownerId, voiceId, personal } for the voice that would play now.
  // `voiceId` is only meaningful for the personal layer — that's the one with a
  // public/private flag, so it's the only one a share link needs to quote in
  // order to stay playable if the recording is (or later becomes) unlisted.
  const currentTargetVoice = () => {
    const ref = currentVerse.reference;
    const m = manualVoiceRef.current;
    if (m) {
      if (m.type === 'tts' || m.type === 'silent') return { ownerId: null, voiceId: null, personal: false };
      if (m.type === 'owner') return { ownerId: verseVoicesRef.current?.[ref]?.byOwnerId || null, voiceId: null, personal: false };
      // 經文書朗讀是另一個經文組上的錄音：留言／分享不對準它。
      if (m.type === 'narration') return { ownerId: null, voiceId: null, personal: false };
      return { ownerId: m.ownerId || null, voiceId: m.voices?.[ref]?.voiceId || null, personal: true, setId: m.voices?.[ref]?.voiceBucket || undefined };
    }
    if (forceTTSRef.current) return { ownerId: null, voiceId: null, personal: false };
    const over = overrideVoicesRef.current?.[ref];
    if (over) return { ownerId: sharedVoiceOwner || myOwnerIdRef.current || null, voiceId: over.voiceId || null, personal: true, setId: over.voiceBucket || personalVoiceSetId };
    // 大眾層：今天的經文等臨時清單，任何人的公開錄音都可能被播出 — 留言/分享
    // 要對準錄音真正所在的大眾 bucket，而不是 daily-<date>。
    const community = communityVoiceBuckets.length ? communityVoicesRef.current?.[ref] : null;
    if (community?.voiceId) return { ownerId: community.ownerId || null, voiceId: community.voiceId || null, personal: true, setId: community.voiceBucket || looseVoiceSetId };
    const latest = latestVoicesRef.current?.[ref];
    if (latest?.voiceId) {
      const author = verseVoicesRef.current?.[ref];
      const isAuthorLayer = author?.voiceId === latest.voiceId;
      if (latest.ownerId) return { ownerId: latest.ownerId, voiceId: isAuthorLayer ? null : latest.voiceId, personal: !isAuthorLayer };
      // Older author-layer recordings can arrive without an ownerId from
      // /voice-latest; the author layer carries the backfilled byOwnerId.
      return { ownerId: (isAuthorLayer && author?.byOwnerId) || null, voiceId: null, personal: false };
    }
    return { ownerId: verseVoicesRef.current?.[ref]?.byOwnerId || null, voiceId: null, personal: false };
  };
  const currentTargetOwnerId = () => currentTargetVoice().ownerId;
  const openCommentsForCurrent = () => {
    const tv = currentTargetVoice();
    const ownerId = tv.ownerId;
    if (!ownerId || !voiceSetId) return;
    const ref = currentVerse.reference;
    const m = manualVoiceRef.current;
    const recordedBy = m?.recordedBy || verseVoicesRef.current?.[ref]?.recordedBy || overrideVoicesRef.current?.[ref]?.recordedBy || communityVoicesRef.current?.[ref]?.recordedBy || '';
    onOpenVoiceComments?.({ setId: tv.setId || voiceSetId, reference: ref, targetOwnerId: ownerId, recordedBy, mine: ownerId === myOwnerIdRef.current });
  };

  // Saving a recording's pause analysis back with it is for whoever may
  // replace that recording: its own recorder (personal layer) or the author
  // layer's recorder (the server also lets the set owner / an admin). Others
  // just keep their measurement on their device.
  const recordingWriter = (rec, isPersonal, isOwnVoice) => {
    // A 經文書 clip is a stretch of a longer recording: its timing is not the
    // recording's, so never store it with the recording.
    if (rec?.clip) return null;
    const mine = myOwnerIdRef.current;
    if (!userEmail || !rec?.voiceId || !mine) return null;
    const personalLayer = rec.source ? rec.source === 'contributor' : isPersonal;
    const recOwner = rec.ownerId || rec.byOwnerId || (isPersonal && isOwnVoice ? mine : null);
    if (recOwner !== mine) return null;
    const setId = personalLayer ? (rec.voiceBucket || personalVoiceSetId) : voiceSetId;
    if (!setId) return null;
    return (voiceAnalysis) => setVoiceApi.saveAnalysis(userEmail, setId, currentVerse.reference, {
      layer: personalLayer ? 'personal' : 'owner', voiceId: rec.voiceId, voiceAnalysis,
    });
  };
  const recordingFileUrl = (rec) => setVoiceApi.fileUrl(rec.voiceBucket || personalVoiceSetId, rec.voiceId, rec.voiceMime);
  // timing: { text, introText (the reference as spoken), isPageStart(i),
  //   persist(analysis|null), isLive() (false once the listener moved on),
  //   onSounding() (the reading is audible) }
  const playCreatorRecording = async (rec, phrasesArr, onPhrase, displayName, onAudioStart, timing = {}) => {
    try {
      // Stream the recording as a file (starts while it downloads, cached by
      // the browser); if that fails — e.g. a server without /sets/voice-file —
      // fall back to the whole base64 download for the rest of the session.
      const bucket = rec.voiceBucket || personalVoiceSetId;
      let dataUrl = voiceAudioCacheRef.current.get(rec.voiceId);
      let streaming = !dataUrl && streamVoiceFilesRef.current;
      if (streaming) {
        dataUrl = recordingFileUrl(rec);
        // Downloaded while the previous verse played → play it from memory.
        const local = await prefetchedRecording(dataUrl);
        if (timing.isLive && !timing.isLive()) return false;
        if (local) { dataUrl = local; streaming = false; }
      } else if (!dataUrl) {
        const res = await setVoiceApi.getAudio(bucket, rec.voiceId);
        if (!res?.data) return false;
        dataUrl = `data:${rec.voiceMime || 'audio/webm'};base64,${res.data}`;
        voiceAudioCacheRef.current.set(rec.voiceId, dataUrl);
      }
      // iOS Safari blocks .play() on Audio elements CREATED outside a user
      // gesture — verse 1 (right after the start tap) would play but verse
      // 2+ (created seconds later) would be rejected and fall back to TTS.
      // Reusing one persistent element keeps the gesture "blessing": once
      // it has played, later src swaps on the SAME element are allowed.
      if (!creatorAudioRef.current) creatorAudioRef.current = new Audio();
      const audio = creatorAudioRef.current;
      try { audio.pause(); } catch { /* noop */ }
      audio.src = dataUrl;
      // 經文書 clip: one verse's stretch of a whole-chapter recording.
      const clip = rec.clip || null;
      const clipStart = clip ? clip.start : 0;
      try { audio.currentTime = clipStart; } catch { /* not loaded yet */ }
      // Some browsers (iOS) ignore a seek before the file's length is known.
      if (clip) {
        const seek = () => { if (audio.currentTime < clipStart - 0.3 || audio.currentTime > clip.end) { try { audio.currentTime = clipStart; } catch { /* retry on next event */ } } };
        audio.addEventListener('loadedmetadata', seek, { once: true });
        audio.addEventListener('canplay', seek, { once: true });
      }
      // 語速: a new src resets playbackRate to defaultPlaybackRate, so set both.
      try { audio.defaultPlaybackRate = playSpeedRef.current; audio.playbackRate = playSpeedRef.current; audio.preservesPitch = true; } catch { /* old browser: normal speed */ }
      // displayName === '' → hide the badge (listener's own voice). undefined
      // (legacy callers) → fall back to the recording's stored name.
      setCreatorVoiceName(displayName !== undefined ? displayName : (rec.recordedBy || ''));
      // Audio is in hand — drop the "loading the reading" hint.
      onAudioStart?.();
      // When each phrase is heard: line the phrases up with the reader's
      // pauses (measured once per recording — stored with it, cached on this
      // device, or measured now from the audio we just fetched). Until a
      // measurement exists, estimate from the phrase lengths.
      // A clip carries its own measurement (narrationClips); the cached one,
      // keyed by voiceId, is of the whole recording — never use it for a clip.
      const stored = cleanVoiceAnalysis(rec.voiceAnalysis);
      let analysis = stored && stored.v === ANALYSIS_VERSION ? stored : (clip ? null : cachedAnalysis(rec.voiceId));
      let source = analysis ? (analysis === stored ? 'stored' : 'cached') : 'estimate';
      const strengths = boundaryStrengths(timing.text || phrasesArr.join(', '), phrasesArr);
      const plan = (a) => {
        if (a && a.pauses.length && phrasesArr.length) {
          const r = alignReading({ analysis: a, phrases: phrasesArr, strengths, introText: timing.introText || '' });
          if (Number.isFinite(r.cost)) return { units: r.units, intro: r.intro, estimated: false };
        }
        return { units: estimateReading({ dur: a?.dur || rec.voiceDur || 8, speech: a?.speech, phrases: phrasesArr, introText: timing.introText || '' }), intro: null, estimated: true };
      };
      let schedule = plan(analysis);
      const measureNow = async ({ force = false } = {}) => {
        if (force) forgetCachedAnalysis(rec.voiceId);
        const a = await analyzeAudioSrc(dataUrl);
        cacheAnalysis(rec.voiceId, a);
        analysis = a;
        source = 'measured';
        schedule = plan(a);
        // The recording's owner keeps the measurement with the recording, so
        // other listeners needn't measure it again.
        if (timing.persist && (force || !stored || stored.v !== ANALYSIS_VERSION)) timing.persist(a).catch(() => {});
        return a;
      };
      // Measuring downloads the whole file. When streaming, wait until the
      // reading is audible so a long recording's first seconds get all the
      // bandwidth (the estimate covers the start).
      const measureLater = !analysis && streaming && !clip;
      if (!analysis && !streaming && !clip) measureNow().catch(() => { /* undecodable here: keep the estimate */ });
      const durMs = (analysis?.dur || rec.voiceDur || 8) * 1000;
      let nextPhraseIdx = 0;
      const showAt = (i) => phraseShowTime(schedule.units, i, { pageStart: Boolean(timing.isPageStart?.(i)), estimated: schedule.estimated, lead: READ_ALONG_LEAD_S });
      let measureStarted = false;
      let clipDone = null; // set below: ends a clip at its last word
      const timeHandler = () => {
        const t = audio.currentTime - clipStart;
        if (clip && audio.currentTime >= clip.end && clipDone) { clipDone(); return; }
        if (!measureStarted && t > 0) {
          measureStarted = true;
          if (measureLater) measureNow().catch(() => { /* undecodable here: keep the estimate */ });
          timing.onSounding?.();
        }
        while (nextPhraseIdx < phrasesArr.length && t >= showAt(nextPhraseIdx)) {
          onPhrase(nextPhraseIdx);
          nextPhraseIdx += 1;
        }
        // 小小手: phrases appear a moment BEFORE they are read, so the hand
        // follows the phrase being heard right now, not the newest one shown.
        if (timing.onProgress) {
          const units = schedule.units;
          let k = -1;
          for (let j = 0; j < units.length && t >= units[j].start; j++) k = j;
          if (k >= 0) timing.onProgress(k, voicedFraction(t, units[k].start, units[k].end, schedule.estimated ? null : analysis?.pauses), !schedule.estimated);
          else if (nextPhraseIdx > 0) timing.onProgress(0, 0, !schedule.estimated);
        }
        if (voiceDebug) {
          const i = Math.max(0, nextPhraseIdx - 1);
          const u = schedule.units[i];
          setVoiceDebugInfo({ t, i, n: phrasesArr.length, start: u?.start, end: u?.end, source: schedule.estimated ? `${source} → estimate` : source, intro: schedule.intro, pauses: analysis?.pauses?.length ?? 0, dur: analysis?.dur, speech: analysis?.speech, storedDur: rec.voiceDur, audioDur: audio.duration });
        }
      };
      // Follow the audio 10× a second (timeupdate alone fires only ~4× a
      // second). Every frame (60×) kept the phone busy for no visible gain —
      // a phrase showing up to 0.1 s later can't be told apart.
      // A newer run that took over the audio element stops this loop.
      const follow = window.setInterval(() => {
        if (audio.ontimeupdate !== timeHandler) { window.clearInterval(follow); return; }
        timeHandler();
      }, 100);
      audio.ontimeupdate = timeHandler;
      if (voiceDebug) {
        voiceDebugActionsRef.current = {
          reanalyse: () => measureNow({ force: true }).catch(() => {}),
          clearStored: () => timing.persist?.(null).catch(() => {}),
          // Everything the alignment saw, to replay it away from the device.
          copy: () => navigator.clipboard?.writeText(JSON.stringify({
            voiceId: rec.voiceId, reference: currentVerse?.reference, version,
            introText: timing.introText || '', text: timing.text || '', phrases: phrasesArr, analysis,
          })),
        };
      }
      let endHandler = null;
      let errHandler = null;
      const finished = await new Promise((resolve) => {
        let done = false;
        const fin = (ok) => { if (!done) { done = true; resolve(ok); } };
        endHandler = () => fin(true);
        if (clip) clipDone = () => { try { audio.pause(); } catch { /* noop */ } fin(true); };
        // A streamed file that fails before any sound → retry the old way.
        const streamFailed = () => streaming && !(audio.currentTime > 0.3);
        errHandler = () => fin(streamFailed() ? 'stream-failed' : false);
        audio.onended = endHandler;
        audio.onerror = errHandler;
        audio.play().catch((e) => fin(e?.name === 'NotAllowedError' || !streamFailed() ? false : 'stream-failed'));
        // Hard cap so a stuck clip can't hang the run — but never fire it
        // while the user has paused mid-clip (Resume will play to the end,
        // and onended then advances).
        window.setTimeout(() => { if (!pausedRecordingRef.current) fin(true); }, durMs / playSpeedRef.current + 15000);
      });
      window.clearInterval(follow);
      setCreatorVoiceName('');
      // Keep the element alive (see gesture note above) — detach OUR handlers
      // only. Runs overlap (a cancelled run resolves after its successor
      // already attached new handlers); unconditional nulling here used to
      // strip the live run's ontimeupdate and freeze the verse display.
      if (audio.ontimeupdate === timeHandler) audio.ontimeupdate = null;
      if (audio.onended === endHandler) audio.onended = null;
      if (audio.onerror === errHandler) audio.onerror = null;
      if (finished === 'stream-failed') {
        streamVoiceFilesRef.current = false;
        return playCreatorRecording(rec, phrasesArr, onPhrase, displayName, onAudioStart, timing);
      }
      return finished;
    } catch {
      setCreatorVoiceName('');
      return false;
    }
  };
  // --- Parasha primary localization ---
  // A parasha set stores its MAIN text in one language (Chinese CUNP). When the
  // reader has picked a different Bible version, fetch each verse's text in that
  // version so the main line follows the version selector — the Hebrew original
  // stays on the secondary line. Reuses the same per-reference lookup the
  // secondary line uses (below); no per-version sets are published. Gated to
  // parasha sets, and a no-op when the chosen version is the set's own language.
  const primaryLang = verseSet?.language || 'cuv';
  // 繁注/繁拼/简拼 read their base script's text (baseLang): 简拼 needs the
  // 简体 passage, while 繁拼 on a 繁體 set needs no lookup at all.
  const localizePrimary = typeof verseSet?.id === 'string'
    && verseSet.id.startsWith('parasha-') && !!version && baseLang(version) !== baseLang(primaryLang);
  const [primaryLookedUpText, setPrimaryLookedUpText] = useState('');
  const [primaryLookupFailed, setPrimaryLookupFailed] = useState(false);
  useEffect(() => {
    if (!localizePrimary || !currentVerse?.reference) { setPrimaryLookedUpText(''); return undefined; }
    let cancelled = false;
    const normalizedKey = normalizeVerseReferenceKey(currentVerse.reference);
    if (!normalizedKey) { setPrimaryLookedUpText(''); setPrimaryLookupFailed(true); return undefined; }
    // 1) localStorage cache from a previous session.
    const cached = getCachedBibleVerse(version, normalizedKey);
    if (cached && isTextLikelyForVersion(cached, version)) { setPrimaryLookedUpText(cached); return undefined; }
    // 2) live fetch — whole passage in the selected version (handles the
    //    chapter-sized ranges parasha "full text" entries carry).
    setPrimaryLookedUpText('');
    setPrimaryLookupFailed(false);
    (async () => {
      const text = await fetchPassageForVersion(normalizedKey, version).catch(() => null);
      if (cancelled) return;
      if (!text) { setPrimaryLookupFailed(true); return; }
      setCachedBibleVerse(version, normalizedKey, text);
      setPrimaryLookedUpText(text);
    })();
    return () => { cancelled = true; };
  }, [localizePrimary, currentVerse, version]);
  // --- A stored passage cut short ---
  // The set editor used to stop after 9 verses of a range (and leave out a
  // verse whose request failed), so many custom sets store only the first
  // part of the passage their reference names. Read the whole passage instead
  // — unless a recording here was plainly made from the stored text.
  const completeKey = useMemo(() => {
    if (localizePrimary || !currentVerse?.reference || !currentVerse?.text) return null;
    if (typeof verseSet?.id !== 'string' || !verseSet.id.startsWith('custom-')) return null;
    const key = normalizeVerseReferenceKey(currentVerse.reference);
    return key && looksCutShort(currentVerse.text, key) ? key : null;
  }, [localizePrimary, currentVerse, verseSet?.id]);
  const [completed, setCompleted] = useState(null); // { ref, text } — text '' = keep the stored one
  useEffect(() => {
    if (!completeKey) return undefined;
    let cancelled = false;
    const ref = currentVerse.reference;
    const stored = currentVerse.text;
    (async () => {
      const tidy = (text) => {
        if (!text || !isTextLikelyForVersion(text, primaryLang)) return '';
        const lang = baseLang(primaryLang);
        // As the editor stores it: CJK verses run on without spaces.
        return (lang === 'cuv' || lang === 'cuvs' || lang === 'tw' ? text.replace(/\s+/g, '') : text.replace(/\s+/g, ' ')).trim();
      };
      let passage = tidy(getCachedBibleVerse(primaryLang, completeKey));
      if (!completesPassage(stored, passage)) {
        const fetched = await fetchPassageForVersion(completeKey, primaryLang).catch(() => null);
        if (cancelled) return;
        passage = tidy(fetched);
        if (passage) setCachedBibleVerse(primaryLang, completeKey, fetched);
      }
      if (!completesPassage(stored, passage)) { setCompleted({ ref, text: '' }); return; }
      // Which one a recording was made from shows in its length.
      await Promise.race([
        Promise.all([verseVoicesReadyRef.current, personalVoicesReadyRef.current]),
        new Promise(resolve => window.setTimeout(resolve, 2500)),
      ]);
      if (cancelled) return;
      const rec = overrideVoicesRef.current?.[ref] || latestVoicesRef.current?.[ref] || verseVoicesRef.current?.[ref] || communityVoicesRef.current?.[ref] || null;
      const whole = !rec || recordingReadsPassage({ stored, passage, analysis: cleanVoiceAnalysis(rec.voiceAnalysis), voiceDur: rec.voiceDur });
      setCompleted({ ref, text: whole ? passage : '' });
    })();
    return () => { cancelled = true; };
  }, [completeKey, currentVerse, primaryLang]);
  const completeSettled = completed?.ref === currentVerse?.reference;
  const completedText = completeKey && completeSettled ? completed.text : '';
  // 〔…〕 stored with older sets (speaker labels, psalm titles, notes) is not Scripture: not shown, not read.
  const primaryText = stripBracketNotes((localizePrimary && primaryLookedUpText) ? primaryLookedUpText : (completedText || currentVerse?.text || ''));
  // The reference as read aloud in version v. A parasha set's references are
  // stored in Chinese; read in another version they need that version's book
  // name, or the voice gets 「創世記第六章…」 and the read-along can't tell the
  // reader's spoken reference from the text.
  const spokenReference = (v) => {
    const ref = currentVerse?.reference || '';
    // 語言切換也一樣：唸 ESV 時要說「Psalms 133:3」，不是「詩篇 chapter 133」。
    // 其他經文組的出處是第一語言（version）寫的。
    const from = isParashaSetId(verseSet?.id) ? primaryLang : version;
    return v && baseLang(v) !== baseLang(from) ? formatVerseReferenceForDisplay(ref, v) : ref;
  };
  // Still fetching this verse in the reader's version: the recorder and the
  // reading wait for it rather than starting on the stored Chinese text.
  const primaryPending = (localizePrimary && !primaryLookedUpText && !primaryLookupFailed) || (Boolean(completeKey) && !completeSettled);
  const primaryTextRef = useRef(primaryText);
  const primaryPendingRef = useRef(primaryPending);
  useEffect(() => { primaryTextRef.current = primaryText; primaryPendingRef.current = primaryPending; }, [primaryText, primaryPending]);

  // In bilingual mode the primary blocks pair with the secondary line by index,
  // so keep Chinese on punctuation splitting (semantic:false) to stay aligned;
  // monolingual reading gets the semantic segmenter. A stored Hebrew set read
  // as the first language carries its verse numerals inline — strip in order.
  const phrases = useMemo(
    () => {
      let text = primaryText;
      if (version === 'he' && text) {
        const span = verseSpanFromKey(normalizeVerseReferenceKey(currentVerse?.reference || ''));
        if (span) text = span.from === span.to
          ? stripLeadingVerseNumeral(text, span.from, { loose: true })
          : stripHebrewVerseMarkers(text, span.from, span.to);
      }
      return splitVersePhrases(text, { semantic: !secondaryVersion });
    },
    [primaryText, secondaryVersion, version, currentVerse]
  );
  const secondaryVerse = useMemo(() => {
    const secondaryVerses = secondaryVerseSet?.verses?.filter(Boolean) || [];
    return findMatchingVerse(currentVerse, verses, secondaryVerses, {
      allowIndexFallback: areLikelyParallelVerseSets(verseSet, secondaryVerseSet)
    });
  }, [currentVerse, secondaryVerseSet, verseSet, verses]);
  // Secondary line is only shown in bilingual mode and pairs by index, so it
  // stays on punctuation splitting (semantic:false) to match the primary.
  // Hebrew stored with its verse letter-numbers ("ט אלה תולדת נח …"): one
  // verse loses its number here; a whole passage carries one per verse, which
  // can't be stripped safely, so it reads as '' and is fetched verse by verse
  // below — as the main line does when Hebrew is the first language.
  const hebrewSpan = useMemo(
    () => (secondaryVersion === 'he' ? verseSpanFromKey(normalizeVerseReferenceKey(currentVerse?.reference || '')) : null),
    [secondaryVersion, currentVerse?.reference]
  );
  const cleanSecondaryText = useCallback((text) => {
    if (!hebrewSpan || !text) return text || '';
    if (hebrewSpan.from === hebrewSpan.to) return stripLeadingVerseNumeral(text, hebrewSpan.from, { loose: true });
    // Whole passages carry one numeral per verse in the stored text; strip
    // them in verse order instead of discarding the text (discarding forced
    // a 9-verse-capped refetch that also leaked the leading numeral back).
    return stripHebrewVerseMarkers(text, hebrewSpan.from, hebrewSpan.to);
  }, [hebrewSpan]);
  const secondaryVerseText = useMemo(() => stripBracketNotes(cleanSecondaryText(secondaryVerse?.text)), [cleanSecondaryText, secondaryVerse]);
  const secondaryPhrases = useMemo(
    () => splitVersePhrases(secondaryVerseText, { semantic: false }),
    [secondaryVerseText]
  );

  // --- Cross-language verse lookup ---
  // Build a fast lookup map: normalizedKey → verse for all loaded secondary-language verses
  const secondaryVerseByRef = useMemo(() => {
    const map = new globalThis.Map();
    for (const v of allSecondaryVerses) {
      const key = normalizeVerseReferenceKey(v.reference);
      if (key && !map.has(key)) map.set(key, v);
    }
    return map;
  }, [allSecondaryVerses]);

  const [lookedUpText, setLookedUpText] = useState('');
  const [lookedUpRef, setLookedUpRef] = useState('');

  useEffect(() => {
    // Already have a match from the paired secondary set → nothing to look up
    if ((secondaryVerse && secondaryVerseText) || !secondaryVersion || !currentVerse?.reference) {
      setLookedUpText('');
      setLookedUpRef('');
      return;
    }

    let cancelled = false;
    const normalizedKey = normalizeVerseReferenceKey(currentVerse.reference);
    if (!normalizedKey) return;

    // 1) Search all loaded verse sets in the secondary language (instant, real Bible text).
    //    Validate that the text is actually in the expected script — verse sets sometimes contain
    //    wrong-language text (e.g. KJV English stored in a Hebrew-labelled set).
    const localMatch = secondaryVerseByRef.get(normalizedKey);
    const localText = cleanSecondaryText(localMatch?.text);
    if (localText && isTextLikelyForVersion(localText, secondaryVersion)) {
      setLookedUpText(localText);
      setLookedUpRef(localMatch.reference);
      // Also persist to localStorage for future sessions
      setCachedBibleVerse(secondaryVersion, normalizedKey, localText);
      return;
    }

    // 2) Check localStorage cache (previously found verses) — validate script too
    const cached = cleanSecondaryText(getCachedBibleVerse(secondaryVersion, normalizedKey));
    if (cached && isTextLikelyForVersion(cached, secondaryVersion)) {
      setLookedUpText(cached);
      setLookedUpRef(formatVerseReferenceForDisplay(currentVerse.reference, secondaryVersion));
      return;
    }

    // 3) Fetch from external Bible API — ESV/KJV via dedicated endpoints,
    //    all other languages via bolls.life free API (real Bible text, not translation)
    setLookedUpText('');
    setLookedUpRef('');
    const englishRef = getEnglishReferenceFromKey(normalizedKey);

    (async () => {
      let text = null;
      let ref = englishRef || currentVerse.reference;

      if (secondaryVersion === 'esv' || secondaryVersion === 'kjv' || secondaryVersion === 'niv') {
        if (englishRef) text = await fetchBibleVerseFromAPI(englishRef, secondaryVersion);
      } else if (secondaryVersion === 'tr' || secondaryVersion === 'my') {
        // bolls.life doesn't carry Turkish or Myanmar/Burmese; use the
        // getbible.net Kutsal Kitap / Judson editions instead. Same input
        // shape (normalizedKey) and output shape (joined verse text).
        text = await fetchVerseFromGetBible(normalizedKey, secondaryVersion);
      } else if (secondaryVersion === 'tw') {
        // 台語漢字本 — served by our own PartyKit proxy.
        text = await fetchVerseFromTaibible(normalizedKey);
      } else if (hebrewSpan) {
        // Verse by verse, each one's letter-number removed (bible.js).
        text = await fetchPassageForVersion(normalizedKey, secondaryVersion);
      } else {
        // Whole-passage fetch (not the 9-verse-capped per-verse one) so a
        // chapter-sized range's second language is complete and cleaned.
        text = await fetchPassageForVersion(normalizedKey, secondaryVersion);
      }

      if (cancelled || !text) return;
      setCachedBibleVerse(secondaryVersion, normalizedKey, text);
      setLookedUpText(text);
      setLookedUpRef(ref);
    })();

    return () => { cancelled = true; };
  }, [currentVerse, secondaryVerse, secondaryVerseText, secondaryVersion, secondaryVerseByRef, cleanSecondaryText, hebrewSpan]);

  const effectiveSecondaryPhrases = useMemo(() => {
    let phrases = [];
    // Only trust secondaryVerse if its text is in the correct script for the version
    if (secondaryVerse && secondaryPhrases.length && isTextLikelyForVersion(secondaryVerseText, secondaryVersion)) {
      phrases = secondaryPhrases;
    } else if (lookedUpText) {
      phrases = splitVersePhrases(lookedUpText, { semantic: false });
    }
    // Per-phrase validation: replace any phrase in the wrong script with '' so it
    // doesn't render. This handles stored verse texts that mix Hebrew with embedded
    // KJV English (or similar cross-language contamination).
    return phrases.map(p => isTextLikelyForVersion(p, secondaryVersion) ? p : '');
  }, [secondaryPhrases, secondaryVerse, secondaryVerseText, lookedUpText, secondaryVersion]);

  const rawSecondaryRef = useMemo(() => {
    if (secondaryVerse) return secondaryVerse.reference;
    if (lookedUpRef) return lookedUpRef;
    return null;
  }, [secondaryVerse, lookedUpRef]);

  // 「雙語對調」：讀經時暫時把第一/第二語言互換,主畫面改用第二語言落字＋朗讀,原第一語言退到
  // 下方小字。純本地狀態(不寫 localStorage、不動 App 全域 version/secondaryVersion)→ 離開讀經頁
  // 元件卸載即自然還原。對調後用第二語言 bucket 的錄音(有的話,見 swapVoiceSetId),否則電腦語音;對調維持整個讀經階段。
  const [swapped, setSwapped] = useState(false);
  const swappedRef = useRef(false);
  useEffect(() => { swappedRef.current = swapped; }, [swapped]);
  // 對調時朗讀第二語言用的 TTS 語音(玩家在「朗讀第二語言」時選的)。純本地、會話性:
  // 不寫入 App 的 verseRain_voiceByVersion,離開讀經頁即消失,不影響 App 語音設定。
  const [swapVoice, setSwapVoice] = useState(null);
  const swapVoiceRef = useRef(null);
  useEffect(() => { swapVoiceRef.current = swapVoice; }, [swapVoice]);
  // 「朗讀第二語言」的語音選單(挑好語音才開始播放)。null = 未開;陣列 = 可選語音清單。
  const [swapVoiceMenu, setSwapVoiceMenu] = useState(null);
  // 系統可用的 TTS 語音清單(voiceschanged 後才會齊全);用來為第二語言列出可選語音。
  const [availableVoices, setAvailableVoices] = useState(() =>
    (typeof window !== 'undefined' && window.speechSynthesis) ? window.speechSynthesis.getVoices() : []);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return undefined;
    const load = () => setAvailableVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);
  // 為第二語言(對調後要朗讀的語言)算可選語音。用「當下」的 getVoices()(iOS 會延後載入,
  // 首次進讀經頁時 React state 可能還沒收到 voiceschanged → 選單列不出日文語音),並沿用
  // 使用者對該語言已存的偏好語音(verseRain_voiceByVersion[secondaryVersion])當預設。
  const liveSecondaryVoiceOptions = () => {
    const live = (typeof window !== 'undefined' && window.speechSynthesis)
      ? (window.speechSynthesis.getVoices() || []) : availableVoices;
    if (live.length) setAvailableVoices(live); // 順手更新 state
    if (!secondaryVersion) return { options: [], preferred: null };
    const secondaryLang = getVoiceLangForVersion(secondaryVersion);
    if (!secondaryLang) return { options: [], preferred: null };
    const matched = live.filter(vc => voiceFitsLang(vc, secondaryLang));
    const options = buildVoiceOptions(dedupeVoices(matched), { cloudLabel: '☁️' });
    let preferred = null;
    try {
      const byVersion = JSON.parse(localStorage.getItem('verseRain_voiceByVersion') || '{}');
      const savedKey = byVersion?.[secondaryVersion];
      if (savedKey) preferred = matched.find(v => voiceMatchesSavedKey(v, savedKey)) || null;
    } catch { /* ignore */ }
    return { options, preferred };
  };
  // 進入對調並(可選)指定語音,然後由 readingKey effect 重新從頭朗讀。
  // 語言切換（瑞爸 2026-11-27 使用者回報）：按下去先「立刻」停掉正在唸的聲音，
  // 新語言也不再先等 350ms、唸章節名——直接從經文第一句開始（swapRestartRef）。
  // 原本畫面先換、舊聲音還唸一段才停，使用者以為沒按到而一直重按。
  const swapRestartRef = useRef(false);
  const [switching, setSwitching] = useState(false);
  const switchingTimerRef = useRef(null);
  const haltForSwitch = () => {
    swapRestartRef.current = true;
    runRef.current += 1; // 正在跑的 playVerse 下一步就放棄
    resumeFromPhraseRef.current = 0;
    stopSpeechIfActive();
    try { creatorAudioRef.current?.pause(); } catch { /* noop */ }
    setSwitching(true);
    window.clearTimeout(switchingTimerRef.current);
    switchingTimerRef.current = window.setTimeout(() => setSwitching(false), 3000);
  };
  useEffect(() => () => window.clearTimeout(switchingTimerRef.current), []);
  const startSwapWithVoice = (voice) => {
    setSwapVoice(voice || null);
    setSwapVoiceMenu(null);
    setSwapped(true);
  };
  const stopSwap = () => {
    setSwapVoiceMenu(null);
    setSwapVoice(null);
    setSwapped(false);
  };
  // 對調後的「有效」語言與片語。currentVerse/導覽/錄音鍵完全不動,只換「哪個語言當主片語」。
  const activePrimaryVersion = swapped ? secondaryVersion : version;
  // 小小手 follows the language being READ (the second language when swapped).
  const [savedHandChoice] = useState(readReadHandChoice);
  const handOn = readHandOn(readHandChoice === undefined ? savedHandChoice : readHandChoice, activePrimaryVersion);
  const handOnRef = useRef(handOn);
  handOnRef.current = handOn;
  const handLangRef = useRef('');
  handLangRef.current = getVoiceLangForVersion(activePrimaryVersion);
  const activeSecondaryVersion = swapped ? version : secondaryVersion;
  const primaryAnnotation = annotationOf(swapped ? secondaryVersion : version);
  const secondaryAnnotation = annotationOf(swapped ? version : secondaryVersion);
  const primaryPhrases = swapped ? effectiveSecondaryPhrases : phrases;
  const secondaryDisplayPhrases = swapped ? phrases : effectiveSecondaryPhrases;
  // 對調時需要的第二語言文字是否已備妥(外部抓取可能還沒回來)→ 決定對調鈕可否按。
  const canSwapToSecondary = effectiveSecondaryPhrases.length > 0;
  // Student mode: one language only — no secondary line, language picker,
  // or swap-read button (the teacher's language is the student's language).
  const hasSecondaryPhrases = Boolean(!studentMode && activeSecondaryVersion && secondaryDisplayPhrases.length);
  // 下方參考節號:對調時顯示原第一語言的節號(格式用原 version);未對調沿用既有的第二語言查得節號。
  const secondaryHeadingText = swapped
    ? formatVerseReferenceForDisplay(currentVerse?.reference, version)
    : (rawSecondaryRef ? formatVerseReferenceForDisplay(rawSecondaryRef, secondaryVersion) : null);
  // 何時該從頭重讀:對調開/關、對調中換第二語言、或對調中第二語言文字晚到(片語數 0→N)。
  // 未對調時固定 'P'(主語言本身變動由既有 play effect 的 version 依賴處理,避免重複重讀)。
  const readingKey = swapped
    ? `S|${secondaryVersion || ''}|${effectiveSecondaryPhrases.length}|${voiceId(swapVoice)}`
    : 'P';

  const imageDateLabel = useMemo(() => {
    const day = (getStableNumber(`${verseSet?.id || verseSet?.title}-${currentVerse?.reference || ''}`) % 31) + 1;
    return `2026-05-${String(day).padStart(2, '0')}`;
  }, [verseSet?.id, verseSet?.title, currentVerse?.reference]);
  // Creator-uploaded custom background (fetched lazily, session-cached).
  const [customBgUrl, setCustomBgUrl] = useState(null);
  useEffect(() => {
    let cancelled = false;
    setCustomBgUrl(null);
    const bg = String(verseSet?.background || '');
    if (!bg.startsWith('custom:')) return undefined;
    // Pictures/music belong to the set on screen (homeSetId: a 經文書 chapter
    // playing a recording kept on another set), else the voice/source set.
    getSetAssetDataUrl(verseSet?.homeSetId || verseSet?.voiceSetId || verseSet?.id, bg.slice('custom:'.length), verseSet?.backgroundMime || 'image/webp')
      .then(url => { if (!cancelled) setCustomBgUrl(url); })
      .catch(() => { /* missing asset — default backgrounds show */ });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verseSet?.background]);

  const backgroundImageUrls = useMemo(() => {
    // Creator-chosen background wins (custom upload, then preset theme);
    // fall back to the default rotating AI backgrounds otherwise.
    if (customBgUrl) return [customBgUrl];
    const preset = getSetBackgroundUrl(verseSet?.background);
    if (preset) return [preset, ...getDailyVerseImageUrls(currentVerse, imageDateLabel, version)];
    return getDailyVerseImageUrls(currentVerse, imageDateLabel, version);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentVerse, imageDateLabel, version, verseSet?.background, customBgUrl]);
  // Video-preset backgrounds: a short muted loop layered over the poster
  // image — the set's author picked a video theme on purpose. Skipped for
  // users who prefer reduced motion; the poster (backgroundImageUrls[0])
  // shows instead.
  const backgroundVideoUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null;
    return getSetBackgroundVideoUrl(verseSet?.background);
  }, [verseSet?.background]);
  const [videoOk, setVideoOk] = useState(true);
  useEffect(() => { setVideoOk(true); }, [backgroundVideoUrl]);
  const [imageIndex, setImageIndex] = useState(0);
  const [imageOk, setImageOk] = useState(true);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [playKey, setPlayKey] = useState(0);
  // 記下現在聽的聲音（瑞爸 2026-11-27）：每換一節、換聲音後一下子回報一次，
  // 關掉播放器時再回報最後的狀態——經文組頁、妥拉頁的分享按鈕就帶得到這個聲音。
  // 明確選了某人（播放方式或播放中切換、或從分享連結來）就記那個人，即使這一節
  // 剛好沒有他的錄音；明確選電腦語音才清掉（explicitTts），其他沒錄音的節不清。
  const heardVoice = () => {
    const m = manualVoiceRef.current;
    if (forceTTSRef.current || m?.type === 'tts' || m?.type === 'silent') return { ownerId: null, explicitTts: true };
    const tv = currentTargetVoice();
    if (m?.type === 'personal' && m.ownerId) return tv.ownerId === m.ownerId ? tv : { ownerId: m.ownerId, voiceId: null, personal: true };
    if (!m && sharedVoiceOwner && tv.ownerId !== sharedVoiceOwner) return { ownerId: sharedVoiceOwner, voiceId: sharedVoiceId, personal: true };
    return tv;
  };
  const currentTargetVoiceRef = useRef(heardVoice);
  currentTargetVoiceRef.current = heardVoice;
  const onVoiceHeardRef = useRef(onVoiceHeard);
  onVoiceHeardRef.current = onVoiceHeard;
  useEffect(() => {
    const report = () => { try { onVoiceHeardRef.current?.(currentTargetVoiceRef.current()); } catch { /* best effort */ } };
    const timer = setTimeout(report, 1500);
    return () => { clearTimeout(timer); report(); };
  }, [currentVerse?.reference, playKey]);
  const [isPaused, setIsPaused] = useState(startPaused);
  // Where Play should pick the verse back up. A creator recording can be truly
  // paused mid-audio, but TTS can't be held, so pausing tears the run down and
  // Play restarts the effect — this ref is what stops that restart from going
  // back to the first phrase. 0 means "from the top".
  const resumeFromPhraseRef = useRef(0);
  const [activePhrase, setActivePhrase] = useState(-1);
  const [phrasePageStart, setPhrasePageStart] = useState(0);
  const [isSettled, setIsSettled] = useState(false);
  // Page-flip transition: while true, the outgoing page's phrases fade out
  // (~0.3s) before phrasePageStart advances, so the reader never shows the
  // old「掉到底→跳到頂」flicker. The ref mirrors it for the reactive
  // paginator effect (which must stand down during a fade).
  const [isPageFading, setIsPageFading] = useState(false);
  const isPageFadingRef = useRef(false);
  useEffect(() => { isPageFadingRef.current = isPageFading; }, [isPageFading]);
  // 預算版位:一頁的最後一句索引(整頁一次擺好,逐句就地淡入,不再逐句 mount 造成右擠)。
  const [phrasePageEnd, setPhrasePageEnd] = useState(0);
  const phrasePageStartRef = useRef(0);
  const phrasePageEndRef = useRef(0);
  useEffect(() => { phrasePageStartRef.current = phrasePageStart; }, [phrasePageStart]);
  useEffect(() => { phrasePageEndRef.current = phrasePageEnd; }, [phrasePageEnd]);
  // 預先量測算好的分頁:[{start,end}]（inclusive）。由隱藏鏡像量測產生。
  const pagesRef = useRef([]);
  const phraseMirrorRef = useRef(null);
  const [phraseContainerWidth, setPhraseContainerWidth] = useState(0);
  const [fontSizeLevel, setFontSizeLevel] = useState(
    RAIN_FONT_LEVELS.includes(initialFontSizeLevel) ? initialFontSizeLevel : DEFAULT_PLAY_FONT_CHOICE
  );
  const [showTopicPicker, setShowTopicPicker] = useState(false);
  // When entered from the lobby's 話語甘霖 card we open the picker AND hold
  // playback: the listener first chooses 每日經文 / 我的最愛 / 主題經文, and only
  // that choice starts the reading (initialized from the prop so the very first
  // play effect on mount already sees it — no race with effect ordering).
  const deferInitialPlayRef = useRef(autoOpenPicker || startPaused);
  const pickerOpenedOnceRef = useRef(false);
  // Auto-open the picker when the player is entered from the lobby's 話語甘霖
  // card, so the listener lands straight on the 每日經文 / 我的最愛 / 主題經文
  // chooser. The parent clears its flag via onAutoPickerOpened so it fires once.
  useEffect(() => {
    if (!autoOpenPicker) return;
    setShowTopicPicker(true);
    onAutoPickerOpened?.();
  }, [autoOpenPicker]); // eslint-disable-line react-hooks/exhaustive-deps
  // When playback is held for a lobby entry, start the default (today's daily
  // verse) once the picker actually closes — an explicit 每日經文 pick or a
  // plain dismiss both land here. A 我的最愛 / 主題經文 pick clears the flag
  // first (it navigates away), so it never auto-starts the daily verse.
  useEffect(() => {
    if (showTopicPicker) { pickerOpenedOnceRef.current = true; return; }
    if (deferInitialPlayRef.current && pickerOpenedOnceRef.current) {
      deferInitialPlayRef.current = false;
      setPlayKey(k => k + 1);
    }
  }, [showTopicPicker]);
  const bgmRef = useRef(null);
  const bgmVolumeRef = useRef(0.18);
  bgmVolumeRef.current = verseSet?.bgMusicVolume ?? 0.18;
  // iPhone: the built-in voice and the music can't play at the same time —
  // whichever starts stops the other — so before the computer voice reads a
  // verse the music fades out and pauses, and once the reading is done it
  // fades back in for the pause between verses. Recordings play alongside
  // the music normally, and other devices are left alone.
  const rampBgm = (a, from, to, ms) => new Promise((resolve) => {
    if (!a?._bgmSetVolume) { resolve(); return; }
    const steps = 10;
    let k = 0;
    const id = window.setInterval(() => {
      k += 1;
      a._bgmSetVolume(from + (to - from) * (k / steps));
      if (k >= steps) { window.clearInterval(id); resolve(); }
    }, ms / steps);
  });
  const quietBgmForSpeech = async () => {
    const a = bgmRef.current;
    if (!isIOSDevice() || !(a instanceof HTMLMediaElement) || a.paused) return;
    a._heldForSpeech = true;
    await rampBgm(a, bgmVolumeRef.current, 0, 350);
    if (a._heldForSpeech) a.pause();
  };
  const restoreBgmAfterSpeech = () => {
    const a = bgmRef.current;
    if (!a?._heldForSpeech) return;
    a._heldForSpeech = false;
    resumeAudioAfterSpeech();
    a._bgmSetVolume?.(0);
    a.play().then(() => rampBgm(a, 0, bgmVolumeRef.current, 900)).catch(() => { a._bgmSetVolume?.(bgmVolumeRef.current); });
  };
  const runRef = useRef(0);
  const topicPickerRef = useRef(null);
  const verseSetIdRef = useRef(verseSet?.id);
  const verseSourceRef = useRef(`${verseSet?.id || ''}-${startVerse?.reference || ''}-${startVerse?.text || ''}`);
  const onListenLoggedRef = useRef(onListenLogged);
  const onStopRef = useRef(onStop);
  const onExitRef = useRef(onExit);
  const playDurationMinutesRef = useRef(playDurationMinutes);
  const playbackStartedAtRef = useRef(Date.now());
  const phraseContainerRef = useRef(null);
  const phraseNodeRefs = useRef([]);
  // 小小手: marks the character / word being read and moves the hand under it
  // (lib/readAlongDom.js works on the DOM directly — no re-render per step).
  const handRef = useRef(null);
  const readAlongRef = useRef(null);
  useEffect(() => {
    const ra = createReadAlong({
      getPhraseNode: (i) => phraseNodeRefs.current[i],
      getContainer: () => phraseContainerRef.current,
      getHand: () => handRef.current,
      getLang: () => handLangRef.current,
    });
    readAlongRef.current = ra;
    return () => { ra.clear(); readAlongRef.current = null; };
  }, []);
  useEffect(() => { if (!handOn) readAlongRef.current?.clear(); }, [handOn]);
  // The words moved (font size, page flip, second language, width): put the
  // hand back under the unit it is on — or hide it if that unit left the page.
  useEffect(() => { readAlongRef.current?.reposition(); }, [fontSizeLevel, hasSecondaryPhrases, phrasePageStart, phrasePageEnd, phraseContainerWidth]);
  const [handDebug, setHandDebug] = useState(null);
  useEffect(() => {
    if (!voiceDebug) return undefined;
    const id = window.setInterval(() => setHandDebug(readAlongRef.current?.getDebug() || null), 500);
    return () => window.clearInterval(id);
  }, [voiceDebug]);
  // Refs for values used inside the auto-play effect but that should NOT re-trigger it
  const phrasesRef = useRef(primaryPhrases);
  const versesRef = useRef(verses);
  const playOnceRef = useRef(playOnce);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => { onListenLoggedRef.current = onListenLogged; }, [onListenLogged]);
  useEffect(() => { onStopRef.current = onStop; }, [onStop]);
  useEffect(() => { onExitRef.current = onExit; }, [onExit]);
  useEffect(() => { playDurationMinutesRef.current = playDurationMinutes; }, [playDurationMinutes]);
  useEffect(() => { phrasesRef.current = primaryPhrases; }, [primaryPhrases]);
  useEffect(() => { versesRef.current = verses; }, [verses]);
  useEffect(() => { playOnceRef.current = playOnce; }, [playOnce]);
  useEffect(() => { onCompleteRef.current = onComplete; }, [onComplete]);

  useEffect(() => {
    playbackStartedAtRef.current = Date.now();
  }, [verseSet?.id, startVerse?.reference, playDurationMinutes]);

  // 雙語對調的重讀觸發:readingKey 變動就 bump playKey → play effect(依賴 playKey)從頭重讀
  // 現在的第一語言。跳過首次掛載(初始播放由既有流程負責,不要多重讀一次)。
  const readingKeyInitRef = useRef(true);
  useEffect(() => {
    if (readingKeyInitRef.current) { readingKeyInitRef.current = false; return; }
    setPlayKey(k => k + 1);
  }, [readingKey]);

  useEffect(() => {
    if (!showTopicPicker) return undefined;

    const closeTopicPickerOnOutsideClick = (event) => {
      if (topicPickerRef.current?.contains(event.target)) return;
      setShowTopicPicker(false);
    };

    document.addEventListener('pointerdown', closeTopicPickerOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeTopicPickerOnOutsideClick);
  }, [showTopicPicker]);

  useEffect(() => {
    const sourceKey = `${verseSet?.id || ''}-${startVerse?.reference || ''}-${startVerse?.text || ''}`;
    if (verseSetIdRef.current === verseSet?.id && verseSourceRef.current === sourceKey) return;
    verseSetIdRef.current = verseSet?.id;
    verseSourceRef.current = sourceKey;
    setCurrentVerse(startVerse || pickRandomVerse(verses));
  }, [verseSet?.id, verses, startVerse]);

  useEffect(() => {
    // Background music source: creator's custom upload > chosen preset
    // (PRESET_BGM; '' or 'preset:random' = shuffle). No music only when the
    // LISTENER chose so (BGM_SILENT, from 播放方式); a set saved with the
    // legacy 'none' shuffles the presets like one whose author never chose.
    let cancelled = false;
    const setup = async () => {
      const choice = normalizeBgmChoice(verseSet?.bgMusic);
      let src = pickPresetBgmFile(choice);
      // The set's own music streams as a file (starts while it downloads,
      // cached by the browser); if that fails, fetch it the old way.
      const custom = choice.startsWith('custom:') ? {
        setId: verseSet?.homeSetId || verseSet?.voiceSetId || verseSet?.id,
        assetId: choice.slice('custom:'.length),
        mime: normalizeAudioMime(verseSet?.bgMusicMime) || 'audio/mpeg',
      } : null;
      if (choice === BGM_SILENT) src = null;
      else if (custom) src = setAssetFileUrl(custom.setId, custom.assetId, custom.mime);
      if (cancelled) return;
      bgmRef.current?.pause();
      bgmRef.current?._bgmDisconnect?.();
      if (!src) { bgmRef.current = null; return; }
      // The player only mounts after the start tap, so autoplay is allowed;
      // custom music may finish downloading mid-verse and joins right away.
      // startLoopingBgm honours the per-set volume on iOS too (Web Audio gain).
      const a = startLoopingBgm(src, verseSet?.bgMusicVolume ?? 0.18, { crossOrigin: Boolean(custom) });
      bgmRef.current = a;
      if (custom) {
        a.addEventListener('error', async () => {
          if (cancelled || bgmRef.current !== a) return;
          let fallback;
          try { fallback = await getSetAssetDataUrl(custom.setId, custom.assetId, custom.mime); } catch { fallback = PRESET_BGM[0].file; /* asset missing */ }
          if (cancelled || bgmRef.current !== a) return;
          a.pause();
          a._bgmDisconnect?.();
          bgmRef.current = startLoopingBgm(fallback, verseSet?.bgMusicVolume ?? 0.18);
        }, { once: true });
      }
    };
    setup();

    return () => {
      cancelled = true;
      runRef.current += 1;
      bgmRef.current?.pause();
      bgmRef.current?._bgmDisconnect?.();
      stopSpeechIfActive();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verseSet?.bgMusic, verseSet?.bgMusicVolume]);

  // useLayoutEffect (not useEffect) so the outgoing verse's revealed/settled
  // phrases are cleared BEFORE the browser paints the new verse. With a plain
  // useEffect the new scene first paints while isSettled/activePhrase still
  // held the previous verse's "all revealed" state, so the last page lingered
  // and then faded out (via the 0.45s opacity transition) before re-revealing.
  // Resetting pre-paint makes the last page disappear immediately — a clean cut
  // between verses instead of a cross-fade.
  React.useLayoutEffect(() => {
    // A different verse always starts from the top, never from a stale
    // resume point left behind by a pause on the previous verse.
    resumeFromPhraseRef.current = 0;
    setPlayKey(k => k + 1);
    setActivePhrase(-1);
    setPhrasePageStart(0);
    setPhrasePageEnd(0);
    phrasePageStartRef.current = 0;
    phrasePageEndRef.current = 0;
    setIsPageFading(false);
    readAlongRef.current?.clear();
    phraseNodeRefs.current = [];
    setIsSettled(false);
    setImageIndex(0);
    setImageOk(true);
    setImageLoaded(false);
  }, [currentVerse?.reference]);

  // Reset animation state for single-verse repeat (playKey changes but reference stays the same)
  useEffect(() => {
    // …but NOT when Play is resuming a paused verse: wiping activePhrase here
    // is what made the blocks vanish and the reading start over.
    if (resumeFromPhraseRef.current > 0) return;
    setActivePhrase(-1);
    setPhrasePageStart(0);
    setPhrasePageEnd(0);
    phrasePageStartRef.current = 0;
    phrasePageEndRef.current = 0;
    setIsPageFading(false);
    setIsSettled(false);
  }, [playKey]);

  useEffect(() => {
    if (imageLoaded || !imageOk || backgroundImageUrls[imageIndex]?.startsWith('data:')) return undefined;
    const timeout = window.setTimeout(() => {
      setImageIndex(current => current < backgroundImageUrls.length - 1 ? current + 1 : current);
    }, 4500);
    return () => window.clearTimeout(timeout);
  }, [backgroundImageUrls, imageIndex, imageLoaded, imageOk]);

  // How long the outgoing page fades before the next phrase takes the top.
  // 換頁:舊頁瞬間清掉(不漸變),只留極短一格讓 DOM 換到新頁,近似硬切。
  const FLIP_FADE_MS = 60;

  // 依「隱藏鏡像」預先量測,把所有 phrases 切成一頁頁(每頁容納到 visualBottomLimit)。
  // 產生 pagesRef.current = [{start,end}]（inclusive）。量測在離屏鏡像上進行,使用者
  // 看不到任何 reflow;真正顯示時整頁一次擺好、逐句就地淡入(不掉落、不右擠、不跳頁)。
  const recomputePages = React.useCallback(() => {
    const mirror = phraseMirrorRef.current;
    const container = phraseContainerRef.current;
    if (!mirror || !container) return;
    // 每次都用真實容器「當下」的寬度餵鏡像(別用可能過期的 state:曾量到動畫過程中的
    // 暫時窄值 → 鏡像太窄、句子換行變多、每句量得過高 → 分頁過度保守,一頁只放一句)。
    const w = container.clientWidth;
    if (w && Math.abs(parseFloat(mirror.style.width) - w) > 1) mirror.style.width = w + 'px';
    const spans = mirror.children;
    if (!spans || spans.length === 0 || !w) { pagesRef.current = []; return; }
    const containerRect = container.getBoundingClientRect();
    const cstyle = getComputedStyle(container);
    const padTop = parseFloat(cstyle.paddingTop) || 0;
    const actionControls = document.querySelector('.continuous-rain-action-controls:not(.continuous-rain-close-topleft)');
    const actionControlsTop = actionControls ? actionControls.getBoundingClientRect().top : window.innerHeight;
    // 真正的視覺底部 = 動作列頂端(播放/分享/麥克風)。填到那裡才不浪費空間。容器已把
    // 下方 padding 縮到很小、border box 會延伸到動作列之下,所以直接用動作列當底,不再被
    // containerRect.bottom 提早卡住(那會讓一頁少放一句)。
    const bottomLimit = actionControlsTop - 12;
    // 保守留邊,避免臨界溢出被 overflow:hidden 裁字。
    const pageHeight = Math.max(1, bottomLimit - (containerRect.top + padTop) - 4);
    const pages = [];
    let start = 0;
    let pageTop = spans[0].offsetTop;
    for (let i = 0; i < spans.length; i += 1) {
      const el = spans[i];
      const bottom = el.offsetTop + el.offsetHeight;
      if (i > start && (bottom - pageTop) > pageHeight) {
        pages.push({ start, end: i - 1 });
        start = i;
        pageTop = el.offsetTop;
      }
    }
    pages.push({ start, end: spans.length - 1 });
    pagesRef.current = pages;
  }, []);

  // 某 phrase 屬於哪一頁(還沒算好時退化成單句一頁,保底不當機)。
  const pageForIndex = React.useCallback((i) => {
    const pages = pagesRef.current;
    if (pages && pages.length) {
      const p = pages.find(pg => i >= pg.start && i <= pg.end);
      if (p) return p;
    }
    return { start: i, end: i };
  }, []);

  // 真實容器寬度變動(視窗/轉向)→ 記錄並重算分頁。ResizeObserver 直接重算,
  // 不完全依賴 state(避免量到動畫暫時窄值後就卡住)。
  useEffect(() => {
    const container = phraseContainerRef.current;
    if (!container) return undefined;
    const sync = () => {
      const w = container.clientWidth;
      if (w) setPhraseContainerWidth(prev => (Math.abs(prev - w) > 1 ? w : prev));
      recomputePages();
    };
    sync();
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(sync);
      ro.observe(container);
    }
    window.addEventListener('resize', sync);
    return () => { if (ro) ro.disconnect(); window.removeEventListener('resize', sync); };
  }, [recomputePages]);

  // 鏡像量測(尺寸/字級/雙語/內容變動)→ 繪製前重算分頁;並在版面沉澱後補算幾次
  // (rAF + 短延遲),避免開場動畫期間量到暫時尺寸。
  React.useLayoutEffect(() => {
    recomputePages();
    const raf = requestAnimationFrame(recomputePages);
    const t1 = window.setTimeout(recomputePages, 180);
    const t2 = window.setTimeout(recomputePages, 520);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [recomputePages, phraseContainerWidth, primaryPhrases, secondaryDisplayPhrases, hasSecondaryPhrases, fontSizeLevel, currentVerse?.reference]);

  // (舊的事後量測/修剪 measureAndTrim / trimOnResize 已移除 —— 分頁改由上方
  //  隱藏鏡像預先算好 pagesRef,顯示時不再需要事後修正,故不會再有「跳頁」。)

  useEffect(() => {
    if (!currentVerse) return undefined;
    // Held after a lobby 話語甘霖 entry until the listener picks from the auto-
    // opened chooser. handlePickDailyVerse lifts this and bumps playKey to start.
    if (deferInitialPlayRef.current) return undefined;
    let cancelled = false;
    const runId = runRef.current + 1;
    runRef.current = runId;
    // Clear the 朗讀者 badge from the PREVIOUS verse right away. If that
    // verse's recording was interrupted (‹ › navigation), its clear only
    // fires when the hung playback promise hits the hard cap — leaving a
    // stale name on verses that then play plain TTS.
    setCreatorVoiceName('');

    const wait = (ms) => new Promise(resolve => window.setTimeout(resolve, ms));

    // Which recording plays for a verse (none → the computer voice).
    const recordingsFor = (reference) => {
      // Priority: my (or the share sender's / picked contributor's) personal
      // voice › set owner's › TTS. forceTTS (picker: 電腦語音) skips both layers.
      // A live manual switch (manualVoiceRef, set by the reader selector) wins
      // over everything for as long as it's set.
      const mv = manualVoiceRef.current;
      let personalRec, ownerRec;
      if (mv) {
        if (mv.type === 'tts' || mv.type === 'silent') { personalRec = null; ownerRec = null; }
        else if (mv.type === 'owner') { personalRec = null; ownerRec = voiceSetId ? (verseVoicesRef.current?.[reference] || null) : null; }
        else if (mv.type === 'narration') { personalRec = null; ownerRec = narrationVoicesRef.current?.[reference] || null; }
        else { personalRec = mv.voices?.[reference] || null; ownerRec = null; }
      } else {
        personalRec = forceTTSRef.current ? null : (overrideVoicesRef.current?.[reference] || null);
        // Default: my/shared voice › newest public human (author or any
        // contributor) › author layer › TTS. latestVoicesRef already picked the
        // most-recent recording across everyone, so a verse with any human voice
        // never falls back to TTS. Author layer stays as a fallback if /voice-latest
        // hasn't resolved. 今天的經文這類臨時清單的 author/latest 層是空的，改用
        // communityVoicesRef（大眾 bucket 的最新公開人聲）補上同一個優先順位。
        const communityRec = (forceTTSRef.current || !communityVoiceBuckets.length) ? null : (communityVoicesRef.current?.[reference] || null);
        const latestRec = (forceTTSRef.current || !voiceSetId) ? null : (latestVoicesRef.current?.[reference] || null);
        const authorRec = (forceTTSRef.current || !voiceSetId) ? null : (verseVoicesRef.current?.[reference] || null);
        // A share link pinned to the set author's OWN voice (vo=author): the
        // author layer lives in verseVoicesRef, not the personal-override bucket
        // loadMerged() reads — so match it here so the recipient hears exactly
        // the voice that was shared instead of the newest-public default.
        if (!personalRec && sharedVoiceOwner && authorRec?.byOwnerId === sharedVoiceOwner) {
          personalRec = authorRec;
        }
        const narrationRec = forceTTSRef.current ? null : (narrationVoicesRef.current?.[reference] || null);
        ownerRec = communityRec || latestRec || authorRec || narrationRec || null;
      }
      // 雙語對調中:第一語言的錄音不適用;改用第二語言 bucket 的錄音(見 swapVoiceSetId),
      // 沒有就電腦語音。
      if (swappedRef.current) {
        personalRec = null; ownerRec = null;
        const sm = swapManualRef.current;
        if (sm?.type === 'tts' || sm?.type === 'silent') return { personalRec, ownerRec };
        // 語言切換（瑞爸 2026-12-01）：這節只要有人用第二語言錄過就播人聲，
        // 都沒有才用電腦語音。順序：這組的第二語言錄音 › 第二語言那組經文上的
        // 錄音 › 整章／整段朗讀切出的那一段（Melody 的 ESV 詩篇、箴言、雅歌、摩西五經）。
        const narrationRec = swapNarrationVoicesRef.current?.[reference] || null;
        const pairedRec = pairedVoicesRef.current?.[reference] || null;
        if (sm?.type === 'narration') ownerRec = narrationRec;
        else if (sm?.type === 'paired') ownerRec = pairedRec;
        else if (sm?.type === 'personal' && swapVoiceSetId) personalRec = sm.voices?.[reference] || null;
        else if (sm?.type === 'owner' && swapVoiceSetId) ownerRec = swapAuthorVoicesRef.current?.[reference] || null;
        else {
          const swapRec = swapVoiceSetId ? (swapLatestVoicesRef.current?.[reference] || swapAuthorVoicesRef.current?.[reference] || null) : null;
          ownerRec = swapRec || pairedRec || narrationRec;
        }
      }
      return { personalRec, ownerRec };
    };

    // The verse after this one, picked now so its recording can download
    // while this one plays (shuffle included: this pick is the one used).
    const pickUpcoming = () => {
      if (loopCurrent) return null;
      const list = versesRef.current || [];
      if (verseSet?.playOrder === 'sequential') {
        const at = list.findIndex(v => v?.reference === currentVerse.reference);
        return list[(at + 1) % Math.max(1, list.length)] || null;
      }
      return pickRandomVerse(list, currentVerse.reference);
    };
    const upcoming = pickUpcoming();
    let prefetchedUpcoming = false;
    const prefetchUpcoming = () => {
      if (prefetchedUpcoming || cancelled || runRef.current !== runId) return;
      prefetchedUpcoming = true;
      if (!upcoming || upcoming.reference === currentVerse.reference || !streamVoiceFilesRef.current) return;
      const { personalRec: p, ownerRec: o } = recordingsFor(upcoming.reference);
      const rec = p || o;
      if (rec?.voiceId && !voiceAudioCacheRef.current.has(rec.voiceId)) prefetchRecording(recordingFileUrl(rec));
    };

    const playVerse = async () => {
      // 剛按「語言切換」：不等、不唸章節名，直接唸經文（見 haltForSwitch）。
      const quickStart = swapRestartRef.current;
      swapRestartRef.current = false;
      if (!quickStart) await wait(350);
      if (cancelled || runRef.current !== runId) return;
      // Parasha read in another version: give its text a moment to arrive so
      // the reading (and a recording's timing) follow that version.
      for (let waited = 0; primaryPendingRef.current && waited < 4000; waited += 100) {
        await wait(100);
        if (cancelled || runRef.current !== runId) return;
      }

      initAudio();
      window.speechSynthesis?.resume?.();
      // Music held back for the computer voice (iPhone, see quietBgmForSpeech)
      // plays at its normal level again until the next reading starts.
      if (bgmRef.current?._heldForSpeech) { bgmRef.current._heldForSpeech = false; bgmRef.current._bgmSetVolume?.(bgmVolumeRef.current); }
      bgmRef.current?.play().catch(() => {});

      const lang = getVoiceLangForVersion(swappedRef.current ? secondaryVersion : version);
      const currentPhrases = phrasesRef.current;

      // 創作者親聲朗讀 — play the creator's recording instead of TTS when one
      // exists for this verse; falls back to TTS on any failure. Find out FIRST
      // (see VOICE_LIST_WAIT_MS) rather than racing a short timer, so a slow
      // connection doesn't turn a real recording into robot speech.
      const loadingTimer = window.setTimeout(() => {
        if (!cancelled && runRef.current === runId) setVoiceLoading(true);
      }, 900);
      const stopLoadingHint = () => { window.clearTimeout(loadingTimer); setVoiceLoading(false); };
      // 指定了某人的聲音（分享連結、播放方式選了錄音者）就多等一點，不先用電腦語音唸。
      let listsReady = false;
      const listsJob = Promise.all([verseVoicesReadyRef.current, personalVoicesReadyRef.current, narrationReadyRef.current, swappedRef.current ? swapVoicesReadyRef.current : null, swappedRef.current ? swapNarrationReadyRef.current : null, swappedRef.current ? pairedReadyRef.current : null]).then(() => { listsReady = true; });
      await Promise.race([listsJob, wait(sharedVoiceOwner ? VOICE_LIST_WAIT_SHARED_MS : VOICE_LIST_WAIT_MS)]);
      // 清單等太久還沒到 → 這節先用電腦語音；清單一到、而且這節其實有人聲，就從這節
      // 開頭改播人聲（每節只換一次：下一輪清單已經到了）。
      if (!listsReady) {
        listsJob.then(() => {
          if (cancelled || runRef.current !== runId) return;
          const late = recordingsFor(currentVerse.reference);
          if ((late.personalRec || late.ownerRec)?.voiceId) { resumeFromPhraseRef.current = 0; setPlayKey(k => k + 1); }
        });
      }
      if (cancelled || runRef.current !== runId) { stopLoadingHint(); return; }
      if (quickStart) { window.clearTimeout(switchingTimerRef.current); setSwitching(false); }
      let creatorPlayed = false;
      const mv = swappedRef.current ? swapManualRef.current : manualVoiceRef.current;
      const { personalRec, ownerRec } = recordingsFor(currentVerse.reference);
      const creatorRec = personalRec || ownerRec;
      if (creatorRec?.voiceId) {
        // Attribution for the green「{name} 親聲朗讀」badge. When it's the
        // listener's OWN voice, show nothing — the blue「這節有你的親聲」badge
        // already covers it, and its stored recordedBy can be a stale
        // playerName (e.g. an earlier "hungry@G"). Set-owner / shared-sender
        // recordings keep their name.
        const isOwnVoice = creatorRec === personalRec
          && (!sharedVoiceOwner || sharedVoiceOwner === myOwnerIdRef.current) && !mv;
        const voiceLabel = isOwnVoice ? '' : (creatorRec.recordedBy || '');
        // Reader-selector label: name it even when it's my own recording, so the
        // switcher shows the current voice clearly.
        setActiveVoiceLabel(isOwnVoice ? t('我的錄音', 'My recording') : (creatorRec.recordedBy || t('錄音', 'Recording')));
        // The hint stays up through the audio download — that is the slow part
        // on a phone — and playCreatorRecording drops it the moment sound
        // actually starts.
        // 版面此時已沉澱(尺寸不再受開場動畫影響)→ 用當下正確寬度重算分頁,
        // 避免用到動畫過程中的暫時窄值(那會讓句子量得過高、一頁少放一句)。
        recomputePages();
        creatorPlayed = await playCreatorRecording(creatorRec, currentPhrases, (i) => {
          if (cancelled || runRef.current !== runId) return;
          recomputePages(); // 每句決定前用當下寬度重算(見 TTS 路徑說明)
          // 逐句就地淡入。頁面預先算好:同頁只淡入(鄰句不動);跨到新頁才整頁淡出→換頁,
          // 絕不「落底→跳頂」。
          const pg = pageForIndex(i);
          if (pg.start !== phrasePageStartRef.current) {
            setIsPageFading(true);
            window.setTimeout(() => {
              if (cancelled || runRef.current !== runId) return;
              setPhrasePageStart(pg.start); setPhrasePageEnd(pg.end);
              phrasePageStartRef.current = pg.start; phrasePageEndRef.current = pg.end;
              setIsPageFading(false);
              setActivePhrase(i);
            }, FLIP_FADE_MS);
          } else {
            if (phrasePageEndRef.current !== pg.end) { setPhrasePageEnd(pg.end); phrasePageEndRef.current = pg.end; }
            setActivePhrase(i);
          }
        }, voiceLabel, stopLoadingHint, {
          // 語言切換中唸的是第二語言的文字。
          text: (swappedRef.current ? currentPhrases.join(' ') : primaryTextRef.current) || '',
          // Readers often say the reference first; it is spotted and skipped.
          // A 經文書 clip is cut from a chapter reading: no reference in it.
          introText: creatorRec.clip ? '' : (swappedRef.current
            ? formatVerseReferenceForSpeech(spokenReference(secondaryVersion), secondaryVersion)
            : formatVerseReferenceForSpeech(spokenReference(version), version)),
          isPageStart: (i) => i > 0 && pageForIndex(i).start === i,
          persist: swappedRef.current ? null : recordingWriter(creatorRec, creatorRec === personalRec, isOwnVoice),
          isLive: () => !cancelled && runRef.current === runId,
          onSounding: prefetchUpcoming,
          onProgress: (k, frac, measured) => {
            const ra = handOnRef.current ? readAlongRef.current : null;
            if (!ra || cancelled || runRef.current !== runId) return;
            // The phrase being heard may be on the page just left (the next
            // page opens early): then wait on the first word of the new one.
            if (!ra.showAtFraction(k, currentPhrases[k], frac, { measured }) && k + 1 < currentPhrases.length) {
              ra.showAtFraction(k + 1, currentPhrases[k + 1], 0, { measured });
            }
          },
        });
        if (cancelled || runRef.current !== runId) { stopLoadingHint(); return; }
      }
      stopLoadingHint();

      // No recording here (or it didn't play): fetch the next one now.
      if (!creatorPlayed) prefetchUpcoming();
      if (!creatorPlayed) {
      // iPhone can't play the computer voice and music at once (each stops
      // the other), so the music fades out while it reads and back in after.
      if (mv?.type !== 'silent') await quietBgmForSpeech();
      if (cancelled || runRef.current !== runId) return;
      // 無聲音 (silent) — same paced block reveal as the TTS path, but speak
      // nothing: just hold each phrase for its estimated duration so the
      // background music carries the reading.
      const silent = mv?.type === 'silent';
      const readAloud = (text, rate, lng, override, hooks) =>
        silent ? wait(estimateSpeechDuration(text, lng) / playSpeedRef.current) : speakTextTimed(text, rate * playSpeedRef.current, lng, override, hooks);
      // TTS path — reflect it in the reader selector.
      if (!cancelled && runRef.current === runId) setActiveVoiceLabel(silent ? t('無聲音', 'No voice') : t('電腦語音', 'Computer voice'));
      // Resuming mid-verse: skip re-announcing the reference and pick the
      // reading up at the phrase we were on. A resume point at or past the end
      // (the verse had already finished) falls back to a normal replay.
      // 朗讀設定 → 讀經文出處 off: never announce, go straight to the verse.
      const resumeAt = resumeFromPhraseRef.current > 0 && resumeFromPhraseRef.current < currentPhrases.length
        ? resumeFromPhraseRef.current
        : 0;
      resumeFromPhraseRef.current = 0;

      if (shouldAnnounceReference({ resumeAt, quickStart, readReference: readReferenceRef.current })) {
        const refVersion = swappedRef.current ? secondaryVersion : version;
        await readAloud(formatVerseReferenceForSpeech(spokenReference(refVersion), refVersion), 0.9, lang, swappedRef.current ? swapVoiceRef.current : null);
        if (cancelled || runRef.current !== runId) return;
        await wait(500);
      }

      // 版面已沉澱 → 用當下正確寬度重算分頁(見上方說明)。
      recomputePages();
      for (let i = resumeAt; i < currentPhrases.length; i++) {
        if (cancelled || runRef.current !== runId) return;
        // 每句決定前用「當下」寬度重算分頁,徹底避免鏡像寬度過期(某些裝置版面沉澱較慢
        // → 一頁少放一句)。同尺寸下結果不變,不會抖動。
        recomputePages();
        // 頁面預先算好:同頁只就地淡入(鄰句不動);跨到新頁才整頁淡出→換頁,
        // 絕不「落底→跳頂」。
        const pg = pageForIndex(i);
        if (pg.start !== phrasePageStartRef.current) {
          setIsPageFading(true);
          await wait(FLIP_FADE_MS);
          if (cancelled || runRef.current !== runId) return;
          setPhrasePageStart(pg.start); setPhrasePageEnd(pg.end);
          phrasePageStartRef.current = pg.start; phrasePageEndRef.current = pg.end;
          setIsPageFading(false);
          await wait(40);
        } else if (phrasePageEndRef.current !== pg.end) {
          setPhrasePageEnd(pg.end); phrasePageEndRef.current = pg.end;
        }
        setActivePhrase(i);
        // 小小手: waits on the phrase's first character / word while it is
        // shown, then follows the voice (silent mode: the paced hold).
        const ra = handOnRef.current ? readAlongRef.current : null;
        const stale = () => cancelled || runRef.current !== runId;
        let follow = null;
        let silentHand = 0;
        if (ra && !silent) {
          follow = ra.followTts(i, currentPhrases[i], 0.86 * playSpeedRef.current * getSpeechRateScale(), stale, {
            spoken: toSpeechText(currentPhrases[i], lang),
            startTimeoutMs: READ_ALONG_LEAD_S * 1000 + 1200,
          });
        } else if (ra) {
          const hold = estimateSpeechDuration(currentPhrases[i], lang) / playSpeedRef.current;
          const from = performance.now();
          silentHand = window.setInterval(() => {
            if (stale()) { window.clearInterval(silentHand); return; }
            ra.showAtFraction(i, currentPhrases[i], (performance.now() - from) / hold);
          }, 60);
        }
        // Show the phrase first, then read it (READ_ALONG_LEAD_S). 剛按語言切換的第一句
        // 已經在畫面上了，不再多等這一秒。
        if (!silent && !(quickStart && i === resumeAt)) {
          await wait(READ_ALONG_LEAD_S * 1000);
          if (cancelled || runRef.current !== runId) { follow?.finish(); return; }
        }
        await readAloud(currentPhrases[i], 0.86, lang, swappedRef.current ? swapVoiceRef.current : null, follow);
        follow?.finish();
        if (silentHand) window.clearInterval(silentHand);
        if (cancelled || runRef.current !== runId) return;
        await wait(180);
      }
      } // end !creatorPlayed (TTS path)
      if (!creatorPlayed) restoreBgmAfterSpeech();

      if (cancelled || runRef.current !== runId) return;
      setActivePhrase(currentPhrases.length);
      setIsSettled(true);
      readAlongRef.current?.clear();
      onListenLoggedRef.current?.(currentVerse);
      const durationLimit = playDurationMinutesRef.current;
      if (durationLimit && Date.now() - playbackStartedAtRef.current >= durationLimit * 60 * 1000) {
        bgmRef.current?.pause();
        onCompleteRef.current?.();
        onStopRef.current?.();
        return;
      }
      await wait(4300);
      if (cancelled || runRef.current !== runId) return;
      if (playOnceRef.current) {
        bgmRef.current?.pause();
        onCompleteRef.current?.();
        return;
      }
      // Single-verse card: a finished verse just replays — moving only happens
      // when the listener taps ‹ ›.
      if (loopCurrent) { setPlayKey(k => k + 1); return; }
      // 按序模式 loops through the set in order; 隨機 (default) shuffles.
      const nextVerse = upcoming || pickUpcoming();
      if (!nextVerse || nextVerse.reference === currentVerse.reference) {
        // Single-verse set — bump playKey to force replay
        setPlayKey(k => k + 1);
      } else {
        setCurrentVerse(nextVerse);
      }
    };

    playVerse();

    return () => {
      cancelled = true;
      runRef.current += 1;
      stopSpeechIfActive();
      // Pause (but never destroy) the shared creator-audio element — it
      // must stay alive to keep iOS's user-gesture blessing for later verses.
      try { creatorAudioRef.current?.pause(); } catch { /* noop */ }
    };
  // playKey is included so single-verse sets can loop via setPlayKey.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentVerse?.reference, version, playKey]);

  const haltPlayback = () => {
    runRef.current += 1;
    readAlongRef.current?.clear();
    pausedRecordingRef.current = false;
    // Any halt that isn't a pause (navigation, close, recording) starts the
    // next play from the top. togglePause re-sets this straight after.
    resumeFromPhraseRef.current = 0;
    bgmRef.current?.pause();
    stopSpeechIfActive();
    // Also silence the creator/personal recording — it plays through a
    // persistent <audio> element that stopSpeechIfActive() doesn't touch, so
    // without this Pause / the 🎙️ record button wouldn't actually stop the
    // voice (you can't record over it).
    try { creatorAudioRef.current?.pause(); } catch { /* noop */ }
  };

  const togglePause = () => {
    const audio = creatorAudioRef.current;
    if (isPaused) {
      setIsPaused(false);
      // First Play after a paused challenge-return lifts the initial-play hold
      // so the reading actually starts.
      deferInitialPlayRef.current = false;
      if (pausedRecordingRef.current && audio) {
        // Resume the recording from exactly where it was paused.
        pausedRecordingRef.current = false;
        try { bgmRef.current?.play?.(); } catch { /* noop */ }
        audio.play().catch(() => setPlayKey(k => k + 1));
      } else {
        // TTS → restart the run, but resumeFromPhraseRef (set when we paused)
        // makes it continue from that phrase rather than the top.
        setPlayKey(k => k + 1);
      }
    } else {
      setIsPaused(true);
      if (audio && audio.src && !audio.paused && !audio.ended) {
        // A voice recording is mid-playback → truly pause it (hold position),
        // WITHOUT killing the run, so Resume continues from here.
        pausedRecordingRef.current = true;
        try { audio.pause(); } catch { /* noop */ }
        try { bgmRef.current?.pause(); } catch { /* noop */ }
      } else {
        // TTS can't be held mid-utterance, so stop the run — but remember the
        // phrase we were on so Play continues from there instead of starting
        // the verse over. Set AFTER haltPlayback, which clears it.
        const resumePoint = activePhrase;
        haltPlayback();
        resumeFromPhraseRef.current = Math.max(0, resumePoint);
      }
    }
  };

  const navigateVerse = (direction) => {
    if (!showNav) return;
    // Moving off the returned-to verse resumes normal auto-play behavior.
    deferInitialPlayRef.current = false;
    setIsPaused(false);
    haltPlayback();
    const len = verses.length;
    if (!len) return;
    if (len === 1) { setPlayKey(k => k + 1); return; }
    let idx = verses.findIndex(v =>
      v.reference === currentVerse?.reference && v.text === currentVerse?.text
    );
    // The exact object may differ (deep-linked copies, edited text) — fall
    // back to reference-only so ‹ › never restart from a wrong position.
    if (idx < 0) idx = verses.findIndex(v => v.reference === currentVerse?.reference);
    if (idx < 0) idx = direction > 0 ? -1 : 0;
    let nextIdx;
    if (clampNav) {
      // Single-verse card: stop at the ends instead of wrapping.
      nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= len) return;
    } else {
      // Wrap around at both ends — the old boundary behavior replayed the
      // last verse forever, which read as「按 › 卡住」.
      nextIdx = ((idx + direction) % len + len) % len;
    }
    const next = verses[nextIdx];
    setCurrentVerse(next);
    // Same reference as the current verse (duplicate refs in a set) would
    // not retrigger the playback effect — force it via playKey.
    if (next?.reference === currentVerse?.reference) setPlayKey(k => k + 1);
  };

  const handlePrevious = () => {
    if (prevDisabled || navAtFirst) return;
    haltPlayback();
    if (onPrevious) {
      onPrevious();
      return;
    }
    navigateVerse(-1);
  };

  const handleNext = () => {
    if (nextDisabled || navAtLast) return;
    haltPlayback();
    if (onNext) {
      onNext();
      return;
    }
    navigateVerse(1);
  };
  // Disable ‹ › at the ends of a single-verse card (clampNav).
  const clampIdx = clampNav
    ? verses.findIndex(v => v.reference === currentVerse?.reference && v.text === currentVerse?.text)
    : -1;
  const navAtFirst = clampNav && clampIdx <= 0;
  const navAtLast = clampNav && clampIdx >= 0 && clampIdx >= verses.length - 1;

  const handleSelectTopicSet = (set) => {
    if (!set?.id || !onSelectTopicSet) return;
    // Navigating to another set — don't let the picker-close effect start the
    // held daily verse; the target set's own player will start playing.
    deferInitialPlayRef.current = false;
    haltPlayback();
    setShowTopicPicker(false);
    onSelectTopicSet(set);
  };
  const handlePickDailyVerse = () => {
    // While held (lobby entry) closing the picker starts today's daily verse
    // via the picker-close effect. Otherwise this jumps to the daily verse.
    if (deferInitialPlayRef.current) { setShowTopicPicker(false); return; }
    setShowTopicPicker(false);
    onSelectDailyVerse?.();
  };
  const handlePickParasha = () => {
    setShowTopicPicker(false);
    onSelectParasha?.();
  };
  const stripTopicPrefix = (title = '') => stripTopicPrefixLabel(title);
  // Parasha sets are published once (Chinese title); show a localized title
  // built from the portion data instead, so the chooser label follows the UI
  // language without re-publishing.
  const localizedParashaTitle = parashaSetTitle(verseSet?.id, uiLang, t);
  const currentTopicLabel = (localizedParashaTitle || label || verseSet?.title || t('經文組', 'Verse Set'));
  const normalizedTopicButtonLabel = stripTopicPrefix(currentTopicLabel);

  // Start the current verse over from its first phrase (headphones: press three times).
  const repeatCurrentVerse = () => {
    deferInitialPlayRef.current = false;
    setIsPaused(false);
    haltPlayback(); // also clears resumeFromPhraseRef → from the top
    setPlayKey(k => k + 1);
  };

  // Headphone / lock-screen buttons (Media Session). A double press sends
  // "nexttrack" and a triple press "previoustrack": next verse, and hear this
  // verse again. A single press (play / pause) keeps the browser's own
  // handling of the playing <audio>, which already works.
  const mediaKeysRef = useRef({});
  mediaKeysRef.current = { next: handleNext, repeat: repeatCurrentVerse };
  useEffect(() => {
    const ms = typeof navigator !== 'undefined' ? navigator.mediaSession : null;
    if (!ms?.setActionHandler) return undefined;
    const set = (action, fn) => { try { ms.setActionHandler(action, fn); } catch { /* action not supported */ } };
    set('nexttrack', () => mediaKeysRef.current.next?.());
    set('previoustrack', () => mediaKeysRef.current.repeat?.());
    return () => { set('nexttrack', null); set('previoustrack', null); };
  }, []);
  const mediaTitle = currentVerse?.reference ? formatVerseReferenceForDisplay(currentVerse.reference, version) : '';
  useEffect(() => {
    const ms = typeof navigator !== 'undefined' ? navigator.mediaSession : null;
    if (!ms || typeof window.MediaMetadata !== 'function' || !mediaTitle) return;
    try { ms.metadata = new window.MediaMetadata({ title: mediaTitle, artist: normalizedTopicButtonLabel || 'VerseRain', album: 'VerseRain' }); } catch { /* ignore */ }
  }, [mediaTitle, normalizedTopicButtonLabel]);
  useEffect(() => () => {
    try { if (navigator.mediaSession) navigator.mediaSession.metadata = null; } catch { /* ignore */ }
  }, []);

  if (!currentVerse) {
    return (
      <div className="continuous-rain-overlay">
        <div className="daily-verse-rain-shell daily-verse-rain-empty">
          {t('這個經文組目前沒有可播放的經文', 'This verse set has no verses to play.')}
        </div>
      </div>
    );
  }

  // translate="no": a browser's auto-translate (Chrome "Always translate")
  // rewrites the verse text mid-rain into a mix of languages. The app already
  // shows the Bible version the user picked, so keep the browser out of it.
  return (
    <div className="continuous-rain-overlay notranslate" translate="no">
      <div className={`daily-verse-rain-shell continuous-rain-shell rain-font-${fontSizeLevel} rain-ink-${PLAY_INK_OPTIONS.some(o => o.value === initialInkColor) ? initialInkColor : DEFAULT_PLAY_INK_CHOICE}`}>
        <div
          className="daily-verse-rain-scene continuous-rain-scene"
          key={`${currentVerse.reference}-${playKey}`}
        >
          {imageOk && (
            <img
              className="daily-verse-rain-image"
              src={backgroundImageUrls[imageIndex]}
              alt=""
              aria-hidden="true"
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setImageLoaded(true)}
              onError={() => {
                setImageLoaded(false);
                setImageIndex(current => {
                  if (current < backgroundImageUrls.length - 1) return current + 1;
                  setImageOk(false);
                  return current;
                });
              }}
            />
          )}
          {backgroundVideoUrl && videoOk && (
            <video
              className="daily-verse-rain-image"
              src={backgroundVideoUrl}
              muted
              loop
              autoPlay
              playsInline
              disablePictureInPicture
              aria-hidden="true"
              style={{ objectFit: 'cover' }}
              // A broken/unsupported clip silently drops this layer — the
              // poster <img> above keeps the scene intact.
              onError={() => setVideoOk(false)}
              onCanPlay={() => setImageLoaded(true)}
            />
          )}
          <div className={`daily-verse-rain-sky ${imageLoaded ? 'has-ai-image' : ''}`} />
          <div className="daily-verse-rain-glow" />
          <div className="daily-verse-rain-drops">
            {DAILY_RAIN_DROPS.map((drop, index) => (
              <span
                key={index}
                className={`depth-${drop.depth}`}
                style={{
                  '--x': drop.left,
                  '--y': drop.top,
                  '--drop-length': drop.length,
                  '--drop-width': drop.width,
                  '--drop-opacity': drop.opacity,
                  '--drop-duration': drop.duration,
                  '--drop-delay': drop.delay,
                  '--drop-drift': drop.drift
                }}
              />
            ))}
          </div>
          <div className="daily-verse-rain-content continuous-rain-content">
            <div className="daily-verse-rain-topbar continuous-rain-topbar">
              {showNav && <button type="button" onClick={handlePrevious} disabled={prevDisabled || navAtFirst} aria-label={t('上一節', 'Previous verse')}>‹</button>}
              {studentMode ? (
                // A child must not wander into another set: no picker, just
                // whose turn it is on this tablet.
                <div
                  data-testid="student-name-badge"
                  className="notranslate"
                  translate="no"
                  style={{ background: 'var(--color-surface)', color: 'var(--color-success-strong)', border: '2px solid var(--color-success-strong)', borderRadius: 999, padding: '0.35rem 1.3rem', fontSize: '1.2rem', fontWeight: 900, whiteSpace: 'nowrap', flexShrink: 0, maxWidth: '52vw', overflow: 'hidden', textOverflow: 'ellipsis', boxShadow: '0 4px 12px rgba(15,23,42,0.18)' }}
                >
                  {studentName ? `${studentAvatar || '⭐'} ${studentName}` : normalizedTopicButtonLabel}
                </div>
              ) : (
              <div ref={topicPickerRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setShowTopicPicker(prev => !prev)}
                  className="daily-verse-rain-date continuous-rain-set-title"
                  style={{ border: '1px solid rgba(255,255,255,0.2)', background: 'rgba(15, 23, 42, 0.35)', color: 'inherit', borderRadius: '12px', padding: '0.5rem 1rem', cursor: 'pointer', fontWeight: 800, fontSize: '1.08rem', maxWidth: '70vw', minWidth: '150px', lineHeight: 1.2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}
                >
                  <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{normalizedTopicButtonLabel}</span>
                  <span style={{ fontSize: '0.8rem', fontWeight: 700, opacity: 0.9, whiteSpace: 'nowrap', letterSpacing: '0.02em' }}>{t('【更多的主題經文】', 'More topic verses')}</span>
                </button>
                {showTopicPicker && (() => {
                  const compareByLabel = (a, b) => {
                    const ta = stripTopicPrefix(a.title) || '';
                    const tb = stripTopicPrefix(b.title) || '';
                    try {
                      return new Intl.Collator('zh-Hant', { collation: 'stroke' }).compare(ta, tb);
                    } catch {
                      return ta.localeCompare(tb, 'zh-Hant');
                    }
                  };
                  const favorites = [...favoriteVerseSets].filter(set => set?.id).sort(compareByLabel);
                  const favoriteIds = new Set(favorites.map(set => set.id));
                  const topics = [...topicSets].filter(set => !favoriteIds.has(set?.id)).sort(compareByLabel);
                  // Anchor the popover just below the title button but center it on the
                  // viewport, not on the (off-centre) button wrapper — otherwise on a phone
                  // its right edge spills off-screen. The whole player is a fixed full-screen
                  // overlay, so position:fixed here is safe and non-scrolling.
                  const anchorRect = topicPickerRef.current?.getBoundingClientRect();
                  const dropTop = anchorRect ? Math.round(anchorRect.bottom + 8) : 72;
                  const renderSetButton = (set, isFavorite = false) => (
                    <button
                      key={set.id}
                      type="button"
                      onClick={() => handleSelectTopicSet(set)}
                      style={{ width: '100%', textAlign: 'center', border: isFavorite ? '1px solid rgba(250, 204, 21, 0.45)' : 'none', borderRadius: '8px', background: set.id === verseSet?.id ? 'rgba(59,130,246,.32)' : (isFavorite ? 'rgba(250,204,21,0.12)' : 'rgba(148,163,184,0.08)'), color: '#e2e8f0', padding: '0.5rem 0.4rem', fontSize: '0.9rem', cursor: 'pointer', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.28rem' }}
                    >
                      {isFavorite && <Star size={13} fill="#facc15" color="#facc15" />}
                      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{stripTopicPrefix(set.title)}</span>
                    </button>
                  );
                  return (
                    <div style={{ position: 'fixed', top: dropTop, left: '50%', transform: 'translateX(-50%)', width: 'min(92vw, 560px)', maxHeight: '60vh', overflowY: 'auto', background: 'rgba(15, 23, 42, 0.94)', border: '1px solid rgba(148, 163, 184, 0.45)', borderRadius: '14px', boxShadow: '0 16px 36px rgba(2,6,23,.45)', zIndex: 30, padding: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      {(onSelectDailyVerse || onSelectParasha) && (
                        <section>
                          <div style={{ display: 'flex', gap: '0.4rem' }}>
                            {onSelectDailyVerse && (
                              <button
                                type="button"
                                onClick={handlePickDailyVerse}
                                style={{ flex: 1, textAlign: 'center', border: '1px solid rgba(129,140,248,0.55)', borderRadius: '8px', background: 'linear-gradient(135deg, rgba(129,140,248,0.30), rgba(99,102,241,0.22))', color: '#e2e8f0', padding: '0.6rem 0.4rem', fontSize: '0.95rem', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                              >
                                <CloudRain size={16} /> {t('每日經文', 'Daily Verse')}
                              </button>
                            )}
                            {onSelectParasha && (
                              <button
                                type="button"
                                onClick={handlePickParasha}
                                style={{ flex: 1, textAlign: 'center', border: '1px solid rgba(16,185,129,0.55)', borderRadius: '8px', background: 'linear-gradient(135deg, rgba(16,185,129,0.30), rgba(5,150,105,0.22))', color: '#e2e8f0', padding: '0.6rem 0.4rem', fontSize: '0.95rem', fontWeight: 800, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
                              >
                                🌿 {t('本週妥拉', 'This Week’s Portion')}
                              </button>
                            )}
                          </div>
                        </section>
                      )}
                      <section>
                        <div style={{ color: '#fde68a', fontSize: '0.78rem', fontWeight: 900, margin: '0 0 0.35rem 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', width: '100%', textAlign: 'center' }}>
                          <Star size={14} fill="currentColor" /> {t('我的最愛', 'Favorites')}
                        </div>
                        {favorites.length > 0 ? (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.35rem' }}>
                            {favorites.map(set => renderSetButton(set, true))}
                          </div>
                        ) : (
                          <div style={{ color: '#94a3b8', fontSize: '0.82rem', padding: '0.45rem 0.35rem', textAlign: 'center', border: '1px dashed rgba(148,163,184,0.35)', borderRadius: '8px' }}>
                            {userEmail ? t('到經文組按星號加入', 'Star sets in Scripture Sets') : t('登入後可加入我的最愛', 'Log in to save favorites')}
                          </div>
                        )}
                      </section>
                      <section>
                        <div style={{ color: '#cbd5e1', fontSize: '0.78rem', fontWeight: 900, margin: '0 0 0.35rem 0.1rem' }}>
                          {t('主題經文', 'Topic verses')}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.35rem' }}>
                          {topics.map(set => renderSetButton(set))}
                        </div>
                      </section>
                    </div>
                  );
                })()}
              </div>
              )}
              {showNav && <button type="button" onClick={handleNext} disabled={nextDisabled || navAtLast} aria-label={t('下一節', 'Next verse')}>›</button>}
            </div>
            {/* Reference, its secondary-language twin and the reader credit all
                share one baseline-aligned row. They used to stack three deep
                above the verse, which is space the falling phrases need more. */}
            <div className="continuous-rain-heading">
              <h2>{formatVerseReferenceForDisplay(currentVerse.reference, activePrimaryVersion)}</h2>
              {hasSecondaryPhrases && secondaryHeadingText && (
                <span className="continuous-rain-secondary-reference" dir={isRtlVersion(activeSecondaryVersion) ? 'rtl' : undefined}>
                  {secondaryHeadingText}
                </span>
              )}
            </div>
            {voiceLoading && (
              <div style={{ textAlign: 'center', margin: '-0.1rem 0 0.4rem', fontSize: '0.82rem' }}>
                <span style={{ color: '#93c5fd', fontWeight: 600 }}>⏳ {t('正在載入朗讀…', 'Loading the reading…')}</span>
              </div>
            )}
            {voiceStatus[currentVerse.reference] === 'processing' ? (
              <div style={{ textAlign: 'center', margin: '-0.1rem 0 0.4rem', fontSize: '0.82rem' }}>
                <span style={{ color: '#93c5fd', fontWeight: 600 }}>⏳ {t('親聲處理中…（可繼續錄下一節）', 'Processing your voice… (you can record the next verse)')}</span>
              </div>
            ) : voiceStatus[currentVerse.reference] === 'error' ? (
              <div style={{ textAlign: 'center', margin: '-0.1rem 0 0.4rem', fontSize: '0.82rem' }}>
                <span style={{ color: '#fca5a5', fontWeight: 600 }}>⚠️ {t('親聲上傳失敗,請重錄', 'Voice upload failed — please re-record')}</span>
              </div>
            ) : myVoiceForCurrent ? (
              <div style={{ textAlign: 'center', margin: '-0.1rem 0 0.4rem', fontSize: '0.82rem' }}>
                <span style={{ color: '#000000', fontWeight: 600, textShadow: '0.06em 0.08em 2px rgba(255, 255, 255, 0.95), 0.12em 0.16em 8px rgba(255, 255, 255, 0.65)' }}>🎙️ {t('我的錄音', 'My recording')}</span>
                <button
                  type="button"
                  onClick={() => toggleMyVoicePublic(currentVerse.reference)}
                  disabled={personalBusy}
                  title={myVoiceForCurrent.public === false
                    ? t('不公開:只有你聽得到(拿到分享連結的人也可以)。點一下改為公開。', 'Private: only you can hear it (plus anyone you send the link to). Tap to make it public.')
                    : t('已公開:別人在這個經文組的語音選單裡可以選擇聽你的聲音。點一下改為不公開。', 'Public: others can pick your voice in this set. Tap to make it private.')}
                  style={{ marginLeft: 8, background: 'transparent', border: `1px solid ${myVoiceForCurrent.public === false ? 'rgba(100,116,139,0.8)' : 'rgba(22,163,74,0.8)'}`, color: myVoiceForCurrent.public === false ? '#475569' : '#16a34a', borderRadius: 6, padding: '1px 8px', cursor: personalBusy ? 'default' : 'pointer', fontSize: '0.75rem', fontWeight: 600, opacity: personalBusy ? 0.5 : 1, textShadow: '0.06em 0.08em 2px rgba(255, 255, 255, 0.85)' }}
                >
                  {myVoiceForCurrent.public === false ? `🔒 ${t('不公開', 'Private')}` : `🌐 ${t('已公開', 'Public')}`}
                </button>
                <button
                  type="button"
                  onClick={() => deleteMyVoice(currentVerse.reference)}
                  disabled={personalBusy}
                  style={{ marginLeft: 8, background: 'transparent', border: '1px solid rgba(220,38,38,0.7)', color: '#dc2626', borderRadius: 6, padding: '1px 8px', cursor: personalBusy ? 'default' : 'pointer', fontSize: '0.75rem', fontWeight: 600, opacity: personalBusy ? 0.5 : 1, textShadow: '0.06em 0.08em 2px rgba(255, 255, 255, 0.85)' }}
                >
                  {t('刪除', 'Delete')} ✕
                </button>
              </div>
            ) : null}
            <div
              ref={phraseContainerRef}
              className={`daily-verse-rain-phrases continuous-rain-phrases ${hasSecondaryPhrases ? 'has-secondary' : ''} ${isSettled ? 'is-settled' : ''} ${isPageFading ? 'is-page-fading' : ''}`}
              data-hand={handOn ? 'on' : undefined}
              aria-live="polite"
            >
              {/* 小小手 — an <i>, so the `> span` phrase rules don't touch it; it is
                  out of the flow and absent from the measuring mirror below. */}
              {handOn && <i ref={handRef} className="ra-hand" aria-hidden="true"><i>👆</i></i>}
              {/* 整頁一次擺好(index 落在 [phrasePageStart..phrasePageEnd] 都在 DOM、占好
                  最終版位),已讀到的句子才淡入(is-revealed);未讀的占位不顯示。→ 逐句
                  就地淡入、鄰句不位移(no drop / no squeeze / no jump)。 */}
              {primaryPhrases.map((phrase, index) => {
                if (index < phrasePageStart || index > phrasePageEnd) return null;
                const secondaryPhrase = hasSecondaryPhrases
                  ? getSecondaryPhrasesForIndex(index, primaryPhrases.length, secondaryDisplayPhrases)
                  : '';
                const revealed = isSettled || index <= activePhrase;
                return (
                <span
                  key={`${phrase}-${index}`}
                  ref={node => {
                    phraseNodeRefs.current[index] = node;
                  }}
                  className={`${index === activePhrase ? 'is-active' : ''} ${revealed ? 'is-revealed' : ''}`}
                >
                  <b dir={isRtlVersion(activePrimaryVersion) ? 'rtl' : undefined}><Annotated text={phrase} mode={primaryAnnotation} perChar={handOn} /></b>
                  {secondaryPhrase && <small dir={isRtlVersion(activeSecondaryVersion) ? 'rtl' : undefined}><Annotated text={secondaryPhrase} mode={secondaryAnnotation} /></small>}
                </span>
                );
              })}
            </div>
            {/* 隱藏量測鏡像:寬度對齊真實容器,含全部句子,用來預先算好分頁(pagesRef)。
                離屏不可見,使用者不會看到任何 reflow。 */}
            <div
              ref={phraseMirrorRef}
              aria-hidden="true"
              className={`daily-verse-rain-phrases continuous-rain-phrases ${hasSecondaryPhrases ? 'has-secondary' : ''}`}
              style={{
                position: 'absolute',
                left: '-99999px',
                top: 0,
                visibility: 'hidden',
                pointerEvents: 'none',
                width: phraseContainerWidth ? `${phraseContainerWidth}px` : undefined,
                height: 'auto',
                maxHeight: 'none',
                minHeight: 0,
                overflow: 'visible',
              }}
            >
              {primaryPhrases.map((phrase, index) => {
                const secondaryPhrase = hasSecondaryPhrases
                  ? getSecondaryPhrasesForIndex(index, primaryPhrases.length, secondaryDisplayPhrases)
                  : '';
                return (
                  <span key={`m-${phrase}-${index}`}>
                    <b dir={isRtlVersion(activePrimaryVersion) ? 'rtl' : undefined}><Annotated text={phrase} mode={primaryAnnotation} perChar={handOn} /></b>
                    {secondaryPhrase && <small dir={isRtlVersion(activeSecondaryVersion) ? 'rtl' : undefined}><Annotated text={secondaryPhrase} mode={secondaryAnnotation} /></small>}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {/* 關閉鈕獨立放在左上角（好找）；沿用 action-controls 的按鈕樣式。 */}
      <div className="continuous-rain-action-controls continuous-rain-close-topleft">
        <button
          type="button"
          className="is-icon is-stop"
          title={t('關閉', 'Close')}
          data-tip={t('關閉', 'Close')}
          onClick={() => {
            haltPlayback();
            // X = user exit → onExit (jump to the playing set's page) when the
            // caller provides one; onStop stays the plain-close / auto-stop path.
            (onExitRef.current || onStopRef.current)?.();
          }}
        >
          <XCircle size={22} />
        </button>
      </div>
      <div className="continuous-rain-action-controls" style={practiceOpen ? { display: 'none' } : undefined} aria-label={t('播放操作', 'Playback actions')}>
        <span className="continuous-rain-primary-actions">
          <button
            type="button"
            className="is-icon is-play-pause"
            title={isPaused ? t('播放', 'Play') : t('暫停', 'Pause')}
            data-tip={isPaused ? t('播放', 'Play') : t('暫停', 'Pause')}
            onClick={togglePause}
          >
            {isPaused ? <Play size={22} fill="currentColor" /> : <Pause size={22} />}
          </button>
          {onChallengeVerse && (
            <button
              type="button"
              className="is-icon"
              title={t('挑戰', 'Challenge')}
              data-tip={t('挑戰', 'Challenge')}
              onClick={() => {
                haltPlayback();
                // The parent opens the shared ⚡ 挑戰 chooser (mode + difficulty,
                // 字卡遊戲) — the same one every other 挑戰 button uses.
                onChallengeVerse(currentVerse);
              }}
            >
              <Zap size={22} />
            </button>
          )}
          {!studentMode && onShareVerse && (
            <button
              type="button"
              className="is-icon"
              disabled={shareBusy}
              title={shareBusy
                ? t('親聲上傳中,請稍候…', 'Uploading your voice…')
                : (myVoiceForCurrent ? t('分享（附上你的親聲）', 'Share (with your voice)') : t('分享', 'Share'))}
              data-tip={shareBusy
                ? t('親聲上傳中…', 'Uploading…')
                : (myVoiceForCurrent ? t('分享（附上你的親聲）', 'Share (with your voice)') : t('分享', 'Share'))}
              onClick={async () => {
                const ref = currentVerse.reference;
                // If this verse's recording is still baking/uploading, wait for it
                // so the shared link actually carries the voice (not owner/TTS).
                const pending = uploadPromisesRef.current[ref];
                if (pending) {
                  setShareBusy(true);
                  try { await pending; } catch { /* share without the voice */ }
                  setShareBusy(false);
                }
                // Carry the voice the sharer is actually hearing (a contributor
                // like Bene, my own, or the author) so the recipient opens
                // straight into that recording. null = TTS → recipient gets the
                // set's own default (newest public voice). currentTargetOwnerId
                // mirrors playVerse's live selection, so it already accounts for
                // "my own wins" and the newest-public-voice default. The voiceId
                // rides along for personal recordings so the link keeps working
                // even if that recording is (or later becomes) unlisted.
                const tv = currentTargetVoice();
                onShareVerse(currentVerse, { voiceOwner: tv.ownerId, voiceId: tv.personal ? tv.voiceId : null });
              }}
            >
              <Share2 size={22} />
            </button>
          )}
          {!studentMode && onToggleFavoriteSet && (
            <button
              type="button"
              className="is-icon"
              style={isFavoriteSet
                ? { borderColor: 'rgba(250,204,21,0.9)', background: 'rgba(250,204,21,0.18)', color: '#facc15' }
                : undefined}
              title={isFavoriteSet
                ? t('從我的最愛移除', 'Remove from favorites')
                : (userEmail ? t('加入我的最愛', 'Add to favorites') : t('登入後可加入我的最愛', 'Log in to save favorites'))}
              data-tip={isFavoriteSet ? t('已在我的最愛', 'In favorites') : t('我的最愛', 'Favorites')}
              onClick={() => onToggleFavoriteSet()}
            >
              <Star size={22} fill={isFavoriteSet ? 'currentColor' : 'none'} />
            </button>
          )}
          {studentMode && (
            <button
              type="button"
              className="is-icon is-primary"
              data-testid="student-practice-btn"
              title={t('跟著唸：錄下自己唸的聲音', 'Read along: record your own voice')}
              data-tip={t('跟著唸', 'Read along')}
              onClick={() => { haltPlayback(); setPracticeOpen(true); }}
            >
              <Mic size={22} />
            </button>
          )}
          {!studentMode && personalVoiceSetId && userEmail && (
            <button
              type="button"
              className={`is-icon ${myVoiceForCurrent ? 'is-primary' : ''}`}
              disabled={swapped || primaryPending}
              title={swapped
                ? t('對調中無法錄音，請先按還原', 'Recording is off while swapped — restore first')
                : (myVoiceForCurrent ? t('重錄我的親聲', 'Re-record my voice') : t('錄我的親聲', 'Record my voice'))}
              data-tip={swapped
                ? t('對調中無法錄音', 'Off while swapped')
                : (myVoiceForCurrent ? t('重錄', 'Re-record') : t('錄音', 'Record'))}
              onClick={() => {
                // 對調中錄音會錄到原第一語言、且以節數為 key 覆蓋該節錄音 → 停用,請先還原。
                if (swapped || primaryPending) return;
                haltPlayback();
                // The text on screen — the reader's version on a parasha set,
                // not the stored Chinese.
                setVoiceRecTarget({ reference: currentVerse.reference, text: primaryText });
              }}
            >
              <Mic size={22} />
            </button>
          )}
        </span>
        <span className="continuous-rain-language-actions">
        {voiceSetId && (activeVoiceLabel || creatorVoiceName) && (
          <span className="continuous-rain-reader" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, justifyContent: 'center', flexWrap: 'wrap', minWidth: 0 }}>
            {/* Student mode: no voice switching — playback already prefers
                the teacher's recording, then the computer voice. */}
            {!studentMode && (
            <button
              type="button"
              onClick={openVoiceSwitchMenu}
              title={t('切換聲音', 'Switch voice')}
              data-tip={t('切換聲音', 'Switch voice')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0.45rem 0.68rem', borderRadius: 999, border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(15,23,42,0.6)', color: '#fff', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', maxWidth: 'min(150px, 30vw)' }}
            >
              <Mic size={16} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{String(activeVoiceLabel || creatorVoiceName)}</span>
              <span style={{ fontSize: '0.7rem', opacity: 0.85 }}>▾</span>
            </button>
            )}
            {currentTargetOwnerId() && (
              <button
                type="button"
                onClick={openCommentsForCurrent}
                title={t('鼓勵這位朗讀者', 'Encourage this reader')}
                data-tip={t('鼓勵這位朗讀者', 'Encourage this reader')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  minWidth: 0,
                  height: 36,
                  padding: '0 0.72rem',
                  borderRadius: 999,
                  border: '1px solid rgba(250,204,21,0.72)',
                  background: 'linear-gradient(135deg, rgba(250,204,21,0.95), rgba(245,158,11,0.9))',
                  color: '#422006',
                  boxShadow: '0 8px 20px rgba(245,158,11,0.28)',
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                <MessageCircle size={16} />
                <span>{t('鼓勵', 'Encourage')}</span>
              </button>
            )}
          </span>
        )}
        {!studentMode && onSecondaryVersionChange && (
          // Tooltip lives on a wrapper span — ::after doesn't render on <select>.
          <span data-tip={t('選擇第二語言', 'Second language')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.32rem' }}>
            <select
              value={secondaryVersion || ''}
              onChange={(event) => onSecondaryVersionChange(event.target.value)}
              title={swapped ? t('正在朗讀第二語言', 'Reading the second language') : t('選擇第二語言', 'Second language')}
              style={{ minWidth: 0, flex: '0 1 142px', maxWidth: '34vw', padding: '0.4rem 0.5rem', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(15,23,42,0.6)', color: '#e2e8f0', fontSize: '0.85rem', cursor: 'pointer' }}
            >
              <option value="">{t('沒有', 'None')}</option>
              {pickableVersionOptions(secondaryVersion).filter(option => option.value !== version).map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </span>
        )}
        {!studentMode && (
          // 朗讀設定: the speed without leaving the player. 讀經文出處 itself is
          // set in 播放方式 (PlayOrderModal, last row) and arrives as `readReference`.
          <ReadAloudSettings
            speed={playSpeed}
            onSpeedChange={onPlaySpeedChange}
            t={t}
          />
        )}
        {!studentMode && secondaryVersion && (
          // 放在「第二語言：…」之後,用文字說明用途:一鍵改用第二語言朗讀,再按還原第一語言。
          <button
            type="button"
            disabled={switching || (!swapped && !canSwapToSecondary)}
            aria-pressed={swapped}
            title={swapped
              ? t('改回第一語言朗讀', 'Back to reading the 1st language')
              : t('暫時改用第二語言朗讀（不改變 App 語言）', 'Temporarily read in the 2nd language (does not change the app language)')}
            onClick={() => {
              // 已對調 → 還原第一語言。未對調 → 讓玩家先選第二語言的朗讀語音再開始播放:
              // 有多個可選語音時開選單;只有一個或沒有就直接用它開始。純本地,不動 App 語言。
              haltForSwitch();
              if (swapped) { stopSwap(); return; }
              // Voice is fixed app-wide (中文 Meijia / English Evan Enhanced):
              // no voice menu — start the swap reading straight away.
              startSwapWithVoice(null);
            }}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap',
              padding: '0.45rem 0.85rem', borderRadius: '999px', fontSize: '0.85rem', fontWeight: 700,
              cursor: switching ? 'wait' : (!swapped && !canSwapToSecondary) ? 'not-allowed' : 'pointer',
              opacity: (switching || (!swapped && !canSwapToSecondary)) ? 0.6 : 1,
              border: swapped ? '1px solid #2563eb' : '1px solid rgba(255,255,255,0.25)',
              background: swapped ? '#2563eb' : 'rgba(15,23,42,0.6)',
              color: '#fff',
            }}
          >
            <ArrowRightLeft size={16} />
            {switching ? t('切換中…', 'Switching…') : t('語言切換', 'Switch language')}
          </button>
        )}
        </span>
      </div>
      {practiceOpen && (
        <StudentPracticeRecorder
          t={t}
          reference={currentVerse?.reference || ''}
          onClose={() => setPracticeOpen(false)}
        />
      )}
      {voiceRecTarget && (
        <VerseVoiceRecorder
          t={t}
          reference={formatVerseReferenceForDisplay(voiceRecTarget.reference, version)}
          verseText={voiceRecTarget.text}
          onUpload={saveMyVoice}
          onCancel={() => setVoiceRecTarget(null)}
          onDone={() => setVoiceRecTarget(null)}
          showShareToggle
          zIndex={3000}
        />
      )}

      {/* 切換聲音 menu — pick which recording (or TTS) reads the set from here on */}
      {!studentMode && voiceMenu && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 3000, padding: '1rem' }} onClick={(e) => { if (e.target === e.currentTarget) setVoiceMenu(null); }}>
          <div style={{ background: '#fff', borderRadius: 14, padding: '1.4rem 1.3rem', width: '100%', maxWidth: 340, boxShadow: '0 20px 40px rgba(0,0,0,0.3)' }}>
            <h3 style={{ margin: '0 0 0.3rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: 8 }}>🎙️ {t('切換聲音', 'Switch voice')}</h3>
            <p style={{ margin: '0 0 1rem', color: '#64748b', fontSize: '0.82rem' }}>{formatVerseReferenceForDisplay(currentVerse.reference, swapped ? secondaryVersion : version)}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {voiceMenuLoading && <div style={{ color: '#94a3b8', fontSize: '0.88rem', textAlign: 'center' }}>{t('載入中…', 'Loading…')}</div>}
              {voiceMenu.options.map((opt, i) => {
                const cur = swapped ? swapManualRef.current : manualVoiceRef.current;
                const active = cur?.type === opt.type && (opt.type === 'owner' || cur?.ownerId === opt.ownerId);
                return (
                  <button key={i} onClick={() => applyVoiceChoice(opt)}
                    style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0.65rem 0.85rem', borderRadius: 10, border: active ? '2px solid #8b5cf6' : '1px solid #e2e8f0', background: active ? '#f5f3ff' : '#f8fafc', color: active ? '#6d28d9' : '#334155', fontSize: '0.92rem', fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
                    <span>🎙️</span>
                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {opt.type === 'owner'
                        ? (opt.recordedBy ? t('作者:{n}', 'Author: {n}').replace('{n}', opt.recordedBy) : t('作者錄音', 'Author'))
                        : `${opt.recordedBy || t('某人', 'Someone')}${opt.mine ? ` ${t('(你)', '(you)')}` : ''}`}
                    </span>
                  </button>
                );
              })}
              {!voiceMenuLoading && voiceMenu.options.length === 0 && (
                <div style={{ color: '#94a3b8', fontSize: '0.85rem', textAlign: 'center', padding: '0.3rem 0' }}>{t('此節目前只有電腦語音', 'Only the computer voice for this verse')}</div>
              )}
              <button onClick={() => applyVoiceChoice({ type: 'tts' })}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0.65rem 0.85rem', borderRadius: 10, border: (swapped ? swapManualRef.current : manualVoiceRef.current)?.type === 'tts' ? '2px solid #8b5cf6' : '1px dashed #cbd5e1', background: '#fff', color: '#64748b', fontSize: '0.92rem', fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
                <span>💻</span><span style={{ flex: 1 }}>{t('電腦語音', 'Computer voice')}</span>
              </button>
              {/* 無聲音 — only background music + blocks, no TTS or recordings. */}
              <button onClick={() => applyVoiceChoice({ type: 'silent' })}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0.65rem 0.85rem', borderRadius: 10, border: (swapped ? swapManualRef.current : manualVoiceRef.current)?.type === 'silent' ? '2px solid #8b5cf6' : '1px dashed #cbd5e1', background: '#fff', color: '#64748b', fontSize: '0.92rem', fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}>
                <span>🔇</span><span style={{ flex: 1 }}>{t('無聲音', 'No voice')}</span>
              </button>
            </div>
            <button onClick={() => setVoiceMenu(null)} style={{ marginTop: '1rem', width: '100%', background: 'transparent', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: '0.9rem' }}>{t('取消', 'Cancel')}</button>
          </div>
        </div>
      )}

      {/* ?voiceDebug=1 — how the recording lines up with the phrases (developer view) */}
      {voiceDebug && !voiceDebugInfo && handDebug && (
        <div className="voice-debug-panel">
          <div>hand · phrase {handDebug.phrase + 1} · {handDebug.units} {handDebug.mode}s · {handDebug.msPerUnit} ms/unit</div>
          <div>start {handDebug.startedBy || '—'} +{handDebug.startAfter ?? '—'} ms · end +{handDebug.endAfter ?? '—'} ms</div>
          <div>boundaries {handDebug.follower.boundaries} · used {handDebug.follower.used}{handDebug.follower.distrusted ? ' · distrusted' : ''} · {handDebug.follower.first.join(' ')}</div>
          <div>pace {handDebug.pace.unit} ms/unit + {handDebug.pace.overhead} ms</div>
        </div>
      )}
      {voiceDebug && voiceDebugInfo && (
        <div className="voice-debug-panel">
          <div>phrase {voiceDebugInfo.i + 1}/{voiceDebugInfo.n} · t {voiceDebugInfo.t.toFixed(2)}s</div>
          <div>heard {voiceDebugInfo.start?.toFixed(2)}–{voiceDebugInfo.end?.toFixed(2)}s</div>
          <div>{voiceDebugInfo.source} · {voiceDebugInfo.pauses} pauses · intro {voiceDebugInfo.intro ? `${voiceDebugInfo.intro.start.toFixed(2)}–${voiceDebugInfo.intro.end.toFixed(2)}s` : 'none'}</div>
          <div>dur {Number(voiceDebugInfo.dur || 0).toFixed(1)}s · speech {voiceDebugInfo.speech ? voiceDebugInfo.speech.map(x => Number(x).toFixed(1)).join('–') : '—'} · stored {voiceDebugInfo.storedDur ?? '—'}s · audio {Number.isFinite(voiceDebugInfo.audioDur) ? voiceDebugInfo.audioDur.toFixed(1) : '—'}s</div>
          <div className="voice-debug-actions">
            <Button size="sm" variant="secondary" onClick={() => voiceDebugActionsRef.current?.reanalyse()}>{t('重新分析', 'Re-analyse')}</Button>
            <Button size="sm" variant="text" onClick={() => voiceDebugActionsRef.current?.clearStored()}>{t('清除已存的分析', 'Clear stored analysis')}</Button>
            <Button size="sm" variant="text" onClick={() => Promise.resolve(voiceDebugActionsRef.current?.copy()).then(() => setVoiceDebugCopied(true)).catch(() => {})}>{t('複製', 'Copy')}{voiceDebugCopied ? ' ✓' : ''}</Button>
          </div>
        </div>
      )}

    </div>
  );
}

const Tooltip = ({ text, children }) => (
  <div className="fancy-tooltip-container">
    {children}
    <div className="fancy-tooltip-text">{text}</div>
  </div>
);
