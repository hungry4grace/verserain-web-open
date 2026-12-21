// 課室 (classroom) tab for Sunday-school tablets. The teacher's device
// manages the class (roster, assignments, QR code); a student tablet that
// joined by QR / class code shows only "who are you? tap your name", in the
// class language. The teacher's 下課 signs every student tablet out so the
// next class can scan in fresh.
// State lives in src/lib/classroom.js, persisted to localStorage — the pilot
// runs on church-owned tablets, so progress stays with the class list until
// the multi-device sync lands.
import { useEffect, useRef, useState } from 'react';
import { Camera, Pencil, Search, Trash2 } from 'lucide-react';
import QrScanner from 'qr-scanner';
import { iosAppSupportsCamera, isInIosNativeApp } from '../lib/platform.js';
import { Button, Disclosure, IconButton, SearchPicker, confirmDialog, toast } from '../ui';
import { QRCodeSVG } from 'qrcode.react';
import { buildJoinUrl, joinCodeFromSearch, stripJoinParam, classCodeFromScan, PENDING_JOIN_KEY } from '../lib/classroom.js';
import {
  createClass, addStudents, assignmentForLevel, setStudentLevel, renameStudent, removeStudent, classSummary, CLASS_LEVELS, setsForLanguage, setClassVersion,
  addStageForLevel, removeStageForLevel, moveStageForLevel, setPathOpenCount, pathForLevel, stageStatuses, currentStageIndex,
  loadClassrooms, saveClassrooms, setActiveStudent, getActiveStudent, setActiveClass, getActiveClass,
} from '../lib/classroom.js';
import { fetchRemoteClass, createRemoteClass, saveRemoteClass, fetchMyClasses, claimRemoteStudent, releaseRemoteStudent, endRemoteSession, deleteRemoteClass, fetchPresence } from '../lib/classroomSync.js';
import { pickableVersionOptions } from '../lib/bible.js';
import TeacherGuide from './TeacherGuide.jsx';
import { getDeviceId, isClaimedByOther, markClassJoined, isRecentlyJoined } from '../lib/classroom.js';

const wrap = { maxWidth: 640, margin: '0 auto', padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', color: 'var(--color-text)' };
const card = { background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: 'var(--space-4) var(--space-5)' };
const input = { width: '100%', padding: '0.7rem 0.9rem', borderRadius: 10, border: '1px solid var(--color-border)', fontSize: '1.05rem', boxSizing: 'border-box' };

// The three levels (CLASS_LEVELS values are the old age codes), translated.
function levelLabel(t, value) {
  if (value === 'preschool') return t('初級班', 'Beginner');
  if (value === 'upper') return t('進深班', 'Advanced');
  return t('成長班', 'Growing');
}

// 「⚙️ 班級設定」 under the class code: rename the class, pick the class
// language, or delete the class. Keyed by class, so the name draft resets
// when the teacher switches classes.
function ClassSettings({ t, cls, onSave, onDelete }) {
  const [name, setName] = useState(cls.name || '');
  const trimmed = name.trim().slice(0, 60);
  const canSave = !!trimmed && trimmed !== cls.name;
  return (
    <Disclosure testId="classroom-settings" title={t('班級設定（名稱、語言、刪除）', 'Class settings (name, language, delete)')} icon="⚙️" storageKey="classroom-settings">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 800, minWidth: 130 }}>{t('班級名稱', 'Class name')}</span>
          <input
            data-testid="classroom-class-name"
            style={{ ...input, flex: '1 1 200px', width: 'auto' }}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && canSave) onSave({ ...cls, name: trimmed }); }}
            aria-label={t('班級名稱', 'Class name')}
          />
          <Button size="sm" disabled={!canSave} data-testid="classroom-class-name-save" onClick={() => onSave({ ...cls, name: trimmed })}>{t('儲存', 'Save')}</Button>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 800, minWidth: 130 }}>{t('這個班的語言', 'Class language')}</span>
          <select
            data-testid="classroom-language"
            value={cls.version || 'cuv-bpmf'}
            onChange={(e) => onSave(setClassVersion(cls, e.target.value))}
            style={{ ...input, flex: '1 1 200px', width: 'auto' }}
          >
            {pickableVersionOptions(cls.version || 'cuv-bpmf').map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <span style={{ color: 'var(--color-text-2)', fontSize: '0.88rem' }}>{t('學生會用這個語言，不用重新指派經文組。', 'Students will use this language — no need to re-assign sets.')}</span>
        </div>
        <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '0.9rem' }}>
          <Button variant="danger" icon={<Trash2 size={18} />} data-testid="classroom-delete-class" onClick={onDelete}>{t('刪除這個班', 'Delete this class')}</Button>
        </div>
      </div>
    </Disclosure>
  );
}

// Class code box + 「掃描 QR Code」, so a student tablet can join without
// typing: the camera reads the teacher's QR and joins straight away.
function JoinByCode({ t, joinCode, setJoinCode, onJoin, onScanned }) {
  const videoRef = useRef(null);
  const scannerRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  // Old App builds crash on getUserMedia (see iosAppSupportsCamera).
  const canScan = !(isInIosNativeApp() && !iosAppSupportsCamera());
  const stopScan = () => {
    try { scannerRef.current?.stop(); scannerRef.current?.destroy(); } catch { /* ignore */ }
    scannerRef.current = null;
    setScanning(false);
  };
  useEffect(() => () => { try { scannerRef.current?.stop(); scannerRef.current?.destroy(); } catch { /* ignore */ } }, []);
  const startScan = async () => {
    setScanError('');
    setScanning(true);
    try {
      await new Promise((r) => setTimeout(r, 0)); // let the <video> mount
      if (!videoRef.current) throw new Error('no video');
      const cameras = await QrScanner.listCameras(true).catch(() => []);
      if (!cameras.length) { setScanError(t('找不到相機，請確認權限。', 'No camera found. Please check permissions.')); setScanning(false); return; }
      const scanner = new QrScanner(videoRef.current, (result) => {
        const code = classCodeFromScan(typeof result === 'string' ? result : result?.data);
        if (!code) return;
        stopScan();
        setJoinCode(code);
        onScanned(code);
      }, { preferredCamera: 'environment', highlightScanRegion: true, highlightCodeOutline: true });
      scannerRef.current = scanner;
      await scanner.start();
    } catch (e) {
      setScanError(e?.name === 'NotAllowedError'
        ? t('相機權限被拒絕，請改用手動輸入。', 'Camera permission denied. Please paste the code instead.')
        : t('無法啟動相機。請改用手動輸入。', 'Could not start camera. Please paste the code instead.'));
      stopScan();
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
      {canScan && !scanning && (
        <Button icon={<Camera size={20} />} onClick={startScan} data-testid="classroom-scan" style={{ minHeight: 56, fontSize: '1.1rem' }}>{t('掃描 QR Code', 'Scan QR Code')}</Button>
      )}
      {scanning && (
        <div>
          <div style={{ borderRadius: 12, overflow: 'hidden', background: 'var(--color-text)', maxWidth: 360, margin: '0 auto' }}>
            <video ref={videoRef} playsInline muted style={{ width: '100%', display: 'block', aspectRatio: '1 / 1', objectFit: 'cover' }} />
          </div>
          <Button variant="secondary" block onClick={stopScan} style={{ marginTop: '0.5rem' }}>{t('停止掃描', 'Stop scanning')}</Button>
        </div>
      )}
      {scanError && <p style={{ color: 'var(--color-danger)', margin: 0 }}>{scanError}</p>}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        <input style={{ ...input, flex: '1 1 160px', width: 'auto', textTransform: 'uppercase' }} value={joinCode} onChange={(e) => setJoinCode(e.target.value)} placeholder={t('輸入老師給的班級碼', 'Enter the teacher’s class code')} data-testid="classroom-join-code" />
        <Button variant="secondary" onClick={onJoin}>{t('加入', 'Join')}</Button>
      </div>
    </div>
  );
}

export default function ClassroomPage({ t, onChildReady, onEndSession, onWholeClass, verseSets = [], version = 'cuv', userEmail = '', studentDevice = null, onJoinedClass, onLeaveClass }) {
  const [classes, setClasses] = useState(loadClassrooms);
  const [activeId, setActiveIdState] = useState(() => getActiveClass() || loadClassrooms()[0]?.id || '');
  const setActiveId = (id) => { setActiveIdState(id); setActiveClass(id); };
  const [className, setClassName] = useState('');
  const [level, setLevel] = useState('lower');
  const [namesText, setNamesText] = useState('');
  const [addLevel, setAddLevel] = useState('lower');
  const [activeStudent, setActiveStudentState] = useState(getActiveStudent);
  const [joinCode, setJoinCode] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [syncNote, setSyncNote] = useState('');
  // Age level whose 「搜尋」 picker is open ('' = none).
  const [searchLevel, setSearchLevel] = useState('');
  // Student being renamed in the teacher list: { name, draft }.
  const [renaming, setRenaming] = useState(null);
  // Scanned a QR code: show "joining…" instead of flashing the teacher page.
  const [joining, setJoining] = useState(() => {
    try { return !!(joinCodeFromSearch(window.location.search) || localStorage.getItem(PENDING_JOIN_KEY)); } catch { return false; }
  });
  const myEmail = String(userEmail || '').toLowerCase();
  // Multi-teacher: a logged-in teacher manages only their own classes.
  // Classes with no owner (made before login existed, or offline) stay
  // visible on this device until claimed by creating synced ones.
  // A class owned by a teacher is managed only by that teacher, logged in.
  // Anyone else (a student phone that lost its student mode, e.g. reopened
  // in another browser or the app) gets "I'm a student" for it instead.
  const visibleClasses = myEmail ? classes.filter((c) => c.owner === myEmail) : classes.filter((c) => !c.owner);
  const unclaimed = myEmail ? classes.filter((c) => !c.owner) : [];
  const joinedClasses = classes.filter((c) => c.owner && c.owner !== myEmail && isRecentlyJoined(c.code));
  // A student tablet only ever shows the class it scanned into.
  const deviceClass = studentDevice ? (classes.find((c) => c.code === studentDevice.code) || null) : null;
  const cls = studentDevice ? deviceClass : (visibleClasses.find((c) => c.id === activeId) || visibleClasses[0] || null);
  // Sets are assigned in the CLASS's language (班級設定), whatever Bible
  // version this device happens to be reading — a teacher on a phone set to
  // 简体 still sees the 繁體 sets of a 繁體 class (and a Japanese class does
  // not list hundreds of Chinese sets).
  const classVersion = cls?.version || version;
  const assignableSets = setsForLanguage(verseSets, classVersion);
  const versesBySetId = new Map((verseSets || []).map((s) => [s.id, (s.verses || []).map((v) => v?.reference).filter(Boolean)]));

  const claimClass = async (local) => {
    let next = { ...local, owner: myEmail };
    if (String(next.code || '').length >= 6) {
      await saveRemoteClass(next, myEmail);
    } else {
      const remote = await createRemoteClass({ name: next.name, level: next.level, students: next.students, assignments: next.assignments || {}, progress: next.progress || {}, teacher: myEmail });
      if (remote) next = { ...next, code: remote.code };
    }
    persist(classes.map((c) => (c.id === next.id ? next : c)));
    setActiveId(next.id);
    setSyncNote(`${t('已綁定到你的帳號', 'Claimed to your account')} ${next.name}`);
  };
  const summary = classSummary(cls);

  const persist = (list) => { setClasses(list); saveClassrooms(list); };
  const updateActive = (next) => {
    persist(classes.map((c) => (c.id === next.id ? next : c)));
    // Teacher edits sync to every iPad in the class (best-effort).
    if (String(next.code || '').length >= 6) {
      saveRemoteClass(next, myEmail).then((remote) => {
        // The server has moved a renamed child's stars; stop sending the rename.
        if (!remote || !next.renames || !Object.keys(next.renames).length) return;
        const sent = JSON.stringify(next.renames);
        const list = loadClassrooms();
        if (list.some((c) => c.id === next.id && JSON.stringify(c.renames) === sent)) {
          persist(list.map((c) => (c.id === next.id ? { ...c, renames: {} } : c)));
        }
      });
    }
  };

  // On open, pull the freshest roster/progress for the synced class.
  // Classes created before sync (short local codes) register on the server
  // here and adopt the 6-char join code other iPads can use.
  useEffect(() => {
    const current = loadClassrooms().find((c) => c.id === getActiveClass()) || loadClassrooms()[0];
    if (current && String(current.code || '').length < 6) {
      createRemoteClass({ name: current.name, level: current.level, students: current.students, assignments: current.assignments || {}, progress: current.progress || {} }).then((remote) => {
        if (!remote) return;
        const upgraded = { ...current, code: remote.code };
        persist(loadClassrooms().map((c) => (c.id === current.id ? upgraded : c)));
        setSyncNote(`${t('這個班已同步，班級碼', 'This class is now synced. Class code')} ${remote.code}`);
      });
      return;
    }
    if (current && String(current.code || '').length >= 6) {
      fetchRemoteClass(current.code).then((remote) => {
        if (!remote) return;
        const local = { ...remote, id: current.id };
        const list = loadClassrooms().map((c) => (c.id === current.id ? local : c));
        persist(list);
        setSyncNote(t('已同步最新名單與進度', 'Synced the latest roster and progress'));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // While the teacher watches this page, pull other tablets' progress in
  // every 30s (the on-open sync above only runs once).
  const activeCode = cls?.code;
  useEffect(() => {
    if (!activeCode || String(activeCode).length < 6) return undefined;
    const timer = setInterval(() => {
      fetchRemoteClass(activeCode).then((remote) => {
        if (!remote) return;
        const list = loadClassrooms();
        const local = list.find((c) => c.code === activeCode);
        if (!local) return;
        const merged = { ...remote, id: local.id };
        const unchanged = JSON.stringify(local.progress) === JSON.stringify(merged.progress)
          && JSON.stringify(local.claims) === JSON.stringify(merged.claims)
          && JSON.stringify(local.students) === JSON.stringify(merged.students)
          && JSON.stringify(local.assignments) === JSON.stringify(merged.assignments);
        if (!unchanged) persist(list.map((c) => (c.id === local.id ? merged : c)));
      });
    }, 30000);
    return () => clearInterval(timer);
  }, [activeCode]);

  // Teacher's 上課中 / 已下課 light: which student tablets checked in during
  // the last minute (they check in every ~20s).
  const [presence, setPresence] = useState(null);
  const [presenceTick, setPresenceTick] = useState(0);
  useEffect(() => {
    setPresence(null);
    if (studentDevice || !activeCode || String(activeCode).length < 6) return undefined;
    let stopped = false;
    const load = () => fetchPresence(activeCode).then((list) => { if (!stopped && list) setPresence(list); });
    load();
    const timer = setInterval(load, 10000);
    return () => { stopped = true; clearInterval(timer); };
  }, [activeCode, studentDevice, presenceTick]);

  const handleCreate = async () => {
    const created = addStudents(createClass(className, { level }), namesText);
    if (created) created.version = version; // teacher's current language → every student
    if (!created) return;
    // Create on the server first so every iPad can join with one code.
    const remote = await createRemoteClass({ name: created.name, level: created.level, version: created.version, students: created.students, assignments: {}, teacher: myEmail });
    created.owner = myEmail;
    const finalClass = remote ? { ...created, code: remote.code } : created;
    persist([...classes, finalClass]);
    setActiveId(finalClass.id);
    setShowCreate(false);
    setClassName(''); setNamesText('');
    setSyncNote(remote
      ? `${t('已建立並同步，班級碼', 'Created and synced. Class code')} ${finalClass.code}`
      : t('目前離線：先存在這台平板，之後可再同步', 'Offline for now: saved on this tablet only'));
  };

  const handleJoinWith = async (rawCode) => {
    const remote = await fetchRemoteClass(String(rawCode || '').trim());
    if (!remote) { setSyncNote(t('找不到這個班級碼，請再確認一次', 'Class code not found — please check it again')); return; }
    joinedClass(remote);
  };

  const joinedClass = (remote) => {
    const local = { ...remote, id: `cls-sync-${remote.code}` };
    const others = loadClassrooms().filter((c) => c.code !== remote.code);
    persist([...others, local]);
    setActiveId(local.id);
    setSyncNote(`${t('已加入班級', 'Joined class')} ${remote.name}`);
    markClassJoined(remote.code);
    // The class's own teacher opening their QR link stays a teacher device.
    if (!(myEmail && remote.owner === myEmail)) onJoinedClass?.(remote);
  };

  // Logged in: pull this teacher's classes from the server so a new tablet
  // (or a second church laptop) shows the same classes immediately.
  useEffect(() => {
    if (!myEmail) return;
    fetchMyClasses(myEmail).then((remote) => {
      if (!remote.length) return;
      const local = loadClassrooms();
      const mine = remote.map((r) => ({ ...r, id: `cls-sync-${r.code}` }));
      const others = local.filter((c) => !mine.some((m) => m.code === c.code) && c.owner !== myEmail);
      const merged = [...others, ...mine];
      persist(merged);
      if (!merged.some((c) => c.id === activeId)) setActiveId(mine[0].id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myEmail]);

  // Scanned the teacher's QR code (/?join=CODE#classroom) → join automatically.
  useEffect(() => {
    let pending = '';
    try { pending = joinCodeFromSearch(window.location.search) || localStorage.getItem(PENDING_JOIN_KEY) || ''; } catch { pending = ''; }
    if (!pending) return;
    try { localStorage.removeItem(PENDING_JOIN_KEY); } catch { /* ignore */ }
    stripJoinParam();
    handleJoinWith(pending).finally(() => setJoining(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleJoin = async () => {
    await handleJoinWith(joinCode);
  };

  const handleAddNames = () => {
    if (!cls) return;
    updateActive(addStudents(cls, namesText, addLevel));
    setNamesText('');
  };

  const pickChild = async (name) => {
    const deviceId = getDeviceId();
    // Duplicate-name guard: a name claimed by another tablet cannot be picked.
    if (cls && isClaimedByOther(cls, name, deviceId)) {
      setSyncNote(`${name} ${t('正在另一台平板使用中', 'is already playing on another tablet')}`);
      return;
    }
    if (cls && String(cls.code || '').length >= 6) {
      const claimed = await claimRemoteStudent(cls.code, name, deviceId);
      if (claimed) {
        const local = { ...claimed, id: cls.id };
        persist(classes.map((c) => (c.id === cls.id ? local : c)));
      } else {
        // Offline or denied: confirm against the server before blocking.
        const fresh = await fetchRemoteClass(cls.code);
        if (fresh && isClaimedByOther(fresh, name, deviceId)) {
          setSyncNote(`${name} ${t('正在另一台平板使用中', 'is already playing on another tablet')}`);
          return;
        }
      }
    }
    setActiveStudent(name);
    setActiveStudentState(name);
    onChildReady?.(name, cls);
  };

  // 下課: every student tablet in this class signs out within a few
  // seconds (they poll the class) and frees its name for the next class.
  const endSession = async () => {
    if (!cls) return;
    const ok = await confirmDialog({
      message: t('下課後，所有學生平板都會登出、回到開始畫面；下一班重新掃 QR code 就可以。確定下課？', 'After class ends, every student tablet signs out and goes back to the start screen; the next class scans the QR code again. End class now?'),
      confirmLabel: t('下課', 'End class'),
    });
    if (!ok) return;
    if (String(cls.code || '').length >= 6) {
      const ended = await endRemoteSession(cls.code, myEmail);
      if (!ended) { setSyncNote(t('下課沒有成功：請確認網路，並用建立這個班的老師帳號登入。', 'Could not end the class: check the connection and log in with the account that created this class.')); return; }
      persist(classes.map((c) => (c.id === cls.id ? { ...ended, id: cls.id } : c)));
    }
    if (activeStudent) releaseRemoteStudent(cls.code, activeStudent, getDeviceId());
    setActiveStudent('');
    setActiveStudentState('');
    onEndSession?.();
    setSyncNote(t('已下課，所有學生平板會在幾秒內登出。', 'Class ended — every student tablet signs out within a few seconds.'));
    setPresenceTick((n) => n + 1);
  };

  const saveRename = () => {
    if (!cls || !renaming) return;
    const draft = renaming.draft.trim();
    if (draft && draft !== renaming.name && cls.students.some((s) => s.name === draft)) {
      toast(t('這個名字已經有了', 'That name is already taken'));
      return;
    }
    if (draft && draft !== renaming.name) updateActive(renameStudent(cls, renaming.name, draft));
    setRenaming(null);
  };

  const deleteStudent = async (name) => {
    if (!cls) return;
    const ok = await confirmDialog({
      message: t('要把「{name}」從這個班移除嗎？他的完成紀錄也會一起刪掉。', 'Remove “{name}” from this class? Their progress is removed too.').replace('{name}', name),
      confirmLabel: t('移除', 'Remove'),
      danger: true,
    });
    if (ok) updateActive(removeStudent(cls, name));
  };

  const forceRelease = async (name) => {
    if (!cls) return;
    await releaseRemoteStudent(cls.code, name, '');
    const claims = { ...(cls.claims || {}) };
    delete claims[name];
    updateActive({ ...cls, claims });
  };

  // 刪除班級: on the server first (so logging in elsewhere doesn't bring it
  // back), then on this device. A class that never synced is local only.
  const deleteClass = async () => {
    if (!cls) return;
    const ok = await confirmDialog({
      message: t('確定要刪除「{name}」嗎？刪除後老師和學生都看不到這個班，在線的學生平板會在幾秒內登出。', 'Delete “{name}”? Neither you nor the students will see this class any more, and student tablets still in it sign out within seconds.').replace('{name}', cls.name),
      confirmLabel: t('刪除', 'Delete'),
      danger: true,
    });
    if (!ok) return;
    if (String(cls.code || '').length >= 6) {
      const result = await deleteRemoteClass(cls.code, myEmail);
      if (result === 'forbidden') { toast.error(t('只有建立這個班的老師帳號可以刪除。', 'Only the account that created this class can delete it.')); return; }
      if (result === 'failed') { toast.error(t('刪除沒有成功，請確認網路後再試。', 'Could not delete — check the connection and try again.')); return; }
    }
    const rest = classes.filter((c) => c.id !== cls.id);
    persist(rest);
    const next = (myEmail ? rest.filter((c) => c.owner === myEmail) : rest.filter((c) => !c.owner))[0];
    setActiveId(next?.id || '');
    toast.success(t('已刪除班級', 'Class deleted'));
  };

  if (joining && !studentDevice) {
    return <div style={wrap}><p style={{ color: 'var(--color-text-2)' }}>{t('正在載入班級…', 'Loading the class…')}</p></div>;
  }

  // 「離開班級」 on a student tablet: this tablet alone leaves the class
  // (same clean-up as 下課, which the app does in onLeaveClass).
  const leaveClass = async () => {
    const ok = await confirmDialog({
      message: t('要離開這個班級嗎？這台平板會回到一般畫面；之後要上課，重新掃 QR code 就好。星星和進度都不會消失。', 'Leave this class? This tablet goes back to the normal screen; to join again, just scan the QR code. Stars and progress are kept.'),
      confirmLabel: t('離開班級', 'Leave class'),
    });
    if (ok) onLeaveClass?.();
  };

  if (studentDevice) {
    return (
      <div style={wrap} data-testid="classroom-student-device">
        {!cls ? <p style={{ color: 'var(--color-text-2)' }}>{syncNote || t('正在載入班級…', 'Loading the class…')}</p> : (
          <>
            <h1 style={{ margin: 0, fontSize: 'var(--fs-display)', textAlign: 'center' }}>{cls.name}</h1>
            {syncNote && syncNote !== `${t('已加入班級', 'Joined class')} ${cls.name}` ? <p style={{ color: 'var(--color-warning-strong)', margin: 0, textAlign: 'center', fontWeight: 700 }}>{syncNote}</p> : null}
            <div style={card}>
              <h2 style={{ marginTop: 0 }}>{t('我是誰？點你的名字', 'Who are you? Tap your name')}</h2>
              {cls.students.length === 0
                ? <p style={{ color: 'var(--color-text-2)' }}>{t('老師還沒有加入學生名字。', 'Your teacher has not added any names yet.')}</p>
                : (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.7rem' }}>
                    {cls.students.map((s) => (
                      <Button
                        key={s.name}
                        variant="secondary"
                        data-testid="classroom-child"
                        disabled={isClaimedByOther(cls, s.name, getDeviceId())}
                        onClick={() => pickChild(s.name)}
                        style={{ padding: '1rem 0.4rem', borderRadius: 14, border: activeStudent === s.name ? '3px solid var(--color-primary)' : undefined, fontSize: '1.15rem', fontWeight: 800, minHeight: 96, flexDirection: 'column', gap: 2, height: 'auto', whiteSpace: 'normal' }}
                      >
                        <span style={{ fontSize: '2rem' }}>{s.avatar}</span>
                        <span>{s.name}</span>
                        <span style={{ fontSize: '0.8rem', color: 'var(--color-text-2)', fontWeight: 600 }}>{levelLabel(t, s.level || cls.level)} · {t('完成經文', 'Verses done')} {cls.progress?.[s.name]?.completed?.length || 0} {t('節', 'verses')} ⭐</span>
                        {isClaimedByOther(cls, s.name, getDeviceId()) && <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--color-warning-strong)' }}>{t('使用中', 'In use')}</span>}
                      </Button>
                    ))}
                  </div>
                )}
            </div>
          </>
        )}
        {onLeaveClass && (
          <div style={{ textAlign: 'center' }}>
            <Button variant="secondary" data-testid="classroom-leave" onClick={leaveClass}>🚪 {t('離開班級', 'Leave class')}</Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={wrap}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem' }}>
        <h1 style={{ margin: 0, fontSize: 'var(--fs-display)' }}>{t('課室', 'Classroom')}</h1>
        <Button variant="secondary" data-testid="classroom-guide" onClick={() => setShowGuide(true)}>📖 {t('說明書', 'Guide')}</Button>
      </div>
      {showGuide && <TeacherGuide t={t} onClose={() => setShowGuide(false)} />}

      {syncNote && !cls ? <p style={{ color: 'var(--color-success-strong)', margin: 0 }}>{syncNote}</p> : null}
      {joinedClasses.length > 0 && (
        <div style={card} data-testid="classroom-joined">
          <h2 style={{ marginTop: 0 }}>{t('這台裝置加入過的班級', 'Classes this device has joined')}</h2>
          <p style={{ color: 'var(--color-text-2)' }}>{t('學生請按「我是學生」回到選名字的畫面；老師請先用自己的帳號登入。', 'Students: tap “I’m a student” to go back to the name list. Teachers: log in with your own account first.')}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {joinedClasses.map((c) => (
              <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span><b>{c.name}</b> · {c.code}</span>
                <Button data-testid="classroom-rejoin" onClick={() => handleJoinWith(c.code)}>{t('我是學生，回到選名字', 'I’m a student — back to the name list')}</Button>
              </div>
            ))}
          </div>
        </div>
      )}
      {myEmail && !cls && unclaimed.length > 0 && (
        <div style={card}>
          <h2 style={{ marginTop: 0 }}>{t('這台裝置上的舊班級', 'Classes saved on this device')}</h2>
          <p style={{ color: 'var(--color-text-2)' }}>{t('這些班級還沒綁定帳號。要把它們變成你的班級，按「綁定到我的帳號」；不是你的就不要按，學生仍可照常用班級碼加入。', 'These classes are not tied to an account yet. Claim the ones that are yours; leave the others — students can still join them by code.')}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {unclaimed.map((c) => (
              <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span><b>{c.name}</b> · {c.code} · {c.students?.length || 0} {t('位學生', 'students')}</span>
                <Button variant="secondary" onClick={() => claimClass(c)}>{t('綁定到我的帳號', 'Claim to my account')}</Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {(!cls || showCreate) && !myEmail ? (
        // Not logged in: this is a student tablet (or a teacher who still
        // has to log in) — only the class-code box, nothing to set up.
        <div style={card} data-testid="classroom-join-only">
          <h2 style={{ marginTop: 0 }}>{t('加入班級（學生平板）', 'Join a class (student tablet)')}</h2>
          <JoinByCode t={t} joinCode={joinCode} setJoinCode={setJoinCode} onJoin={handleJoin} onScanned={handleJoinWith} />
        </div>
      ) : (!cls || showCreate) ? (
        <div style={card}>
          <h2 style={{ marginTop: 0 }}>{t('建立班級', 'Create a class')}</h2>
          {cls && showCreate && (
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.8rem' }}>
              {visibleClasses.map((c) => (
                <Button key={c.id} variant="secondary" onClick={() => { setActiveId(c.id); setShowCreate(false); }}>{c.name}</Button>
              ))}
              <Button variant="text" onClick={() => setShowCreate(false)}>{t('取消', 'Cancel')}</Button>
            </div>
          )}
          <p style={{ color: 'var(--color-text-2)' }}>{t('先建一個班、輸入學生名字，之後小朋友只要點自己的名字就可以玩，不用電郵。', 'Create a class and add student names. Children just tap their name — no email needed.')}</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <input style={input} value={className} onChange={(e) => setClassName(e.target.value)} placeholder={t('班級名稱，例如：兒童主日學、成人主日學', 'Class name, e.g. Kids Sunday School, Adult Sunday School')} />
            <select style={input} value={level} onChange={(e) => setLevel(e.target.value)} data-testid="classroom-level">
              {CLASS_LEVELS.map((l) => <option key={l.value} value={l.value}>{levelLabel(t, l.value)}</option>)}
            </select>
            <textarea style={{ ...input, minHeight: 110 }} value={namesText} onChange={(e) => setNamesText(e.target.value)} placeholder={t('學生名字，一行一個', 'Student names, one per line')} />
            <Button onClick={handleCreate}>{t('建立班級', 'Create class')}</Button>
          </div>
          <div style={{ marginTop: '1rem', borderTop: '1px solid var(--color-border)', paddingTop: '1rem' }}>
            <h3 style={{ marginTop: 0 }}>{t('加入班級（學生平板）', 'Join a class (student tablet)')}</h3>
            <JoinByCode t={t} joinCode={joinCode} setJoinCode={setJoinCode} onJoin={handleJoin} onScanned={handleJoinWith} />
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {visibleClasses.length > 1 && visibleClasses.map((c) => (
              <Button key={c.id} variant={c.id === activeId ? 'primary' : 'secondary'} onClick={() => setActiveId(c.id)}>{c.name}</Button>
            ))}
            <Button variant="secondary" data-testid="classroom-new-class" onClick={() => setShowCreate(true)}>＋ {t('新增班級', 'New class')}</Button>
          </div>

          <div style={card}>
            <h2 style={{ marginTop: 0 }}>{cls.name} · {t('班級碼', 'Class code')} <span data-testid="classroom-code" style={{ letterSpacing: 2 }}>{cls.code}</span></h2>
            {presence && (
              <div data-testid="classroom-presence" style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem', flexWrap: 'wrap', fontWeight: 800, margin: '0 0 0.6rem', color: presence.length ? 'var(--color-success-strong)' : 'var(--color-text-2)' }}>
                {presence.length
                  ? `🟢 ${t('上課中：', 'In class: ')}${presence.length} ${t('台學生平板在線', 'student tablets online')}`
                  : `⚪ ${t('已下課：沒有學生平板在線', 'Class over: no student tablets online')}`}
                {presence.length > 0 && (
                  <span style={{ fontWeight: 600, color: 'var(--color-text-2)' }}>（{presence.map((p) => p.name || t('還沒選名字', 'no name yet')).join('、')}）</span>
                )}
              </div>
            )}
            <p style={{ color: 'var(--color-text-2)', marginTop: 0 }}>{t('學生平板掃 QR code（或在「加入班級」輸入班級碼）就會變成學生機，只看到名字。老師在別的裝置登入同一個帳號，就會看到這個班。', 'Student tablets scan the QR code (or enter the class code under Join a class) and show only the name list. Log in with the same account on another device to manage this class there.')}</p>
            {String(cls.code || '').length >= 6 && (
              <div style={{ textAlign: 'center', margin: '0.6rem 0' }} data-testid="classroom-qr">
                <QRCodeSVG value={buildJoinUrl(cls.code, window.location.origin)} size={148} />
                <div style={{ color: 'var(--color-text-2)', fontSize: '0.85rem', marginTop: 4 }}>{t('學生平板掃這個 QR code 就自動加入', 'Students scan this QR code to join automatically')}</div>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '0.8rem' }}>
              <div>
                {syncNote ? <p style={{ color: 'var(--color-success-strong)', marginTop: 0 }}>{syncNote}</p> : null}
                <p style={{ color: 'var(--color-text-2)', margin: 0 }}>
                  {t('學生', 'Students')} {summary.students} · {t('完成經文', 'Verses done')} {summary.versesDone} {t('節', 'verses')} ⭐
                </p>
              </div>
              <Button
                variant="secondary"
                data-testid="classroom-end-class"
                onClick={endSession}
                title={t('下課（結束這次使用）', 'End class (finish this session)')}
                aria-label={t('下課（結束這次使用）', 'End class (finish this session)')}
                style={{ width: 66, height: 66, minHeight: 66, borderRadius: '50%', padding: 0, flexShrink: 0, fontSize: '0.95rem', fontWeight: 800, background: 'var(--color-surface)', color: 'var(--color-danger)', border: '2px solid var(--color-danger)' }}
              >{t('下課', 'End class')}</Button>
            </div>
          </div>

          <ClassSettings key={cls.id} t={t} cls={cls} onSave={updateActive} onDelete={deleteClass} />

          <div style={card}>
            <h2 style={{ marginTop: 0 }}>{t('指派經文（依程度）', 'Assign verses (by level)')}</h2>
            <p style={{ color: 'var(--color-text-2)' }}>{t('同一個班可以有不同程度：每個程度指派不同經文組，學生點名字後自動進入自己程度的那一組。', 'One class can mix levels: assign a different set per level — each student goes straight to their level’s set.')}</p>
            <p style={{ color: 'var(--color-text-2)', margin: '0 0 0.9rem' }}>{t('只顯示這個班級語言的經文組；要換語言，請改上方「班級設定」裡的語言。', 'Only verse sets in this class’s language are shown; to change it, edit the language in “Class settings” above.')}</p>
            {assignableSets.length === 0 && <p style={{ color: 'var(--color-warning-strong)', fontWeight: 700 }}>{t('這個班級的語言還沒有可指派的經文組', 'No verse sets in this class’s language yet')}</p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {CLASS_LEVELS.map((l) => {
                const path = pathForLevel(cls, l.value);
                const stages = path?.stages || [];
                // Sets already on the path are not offered again; a stage set
                // in another language stays visible on the path itself.
                const options = assignableSets.filter((s) => !stages.some((st) => st.setId === s.id));
                return (
                  <div key={l.value} style={{ borderTop: '1px solid var(--color-border)', paddingTop: '0.7rem' }}>
                    <div style={{ fontWeight: 800, marginBottom: '0.45rem' }}>{levelLabel(t, l.value)}</div>
                    {stages.length === 0 && <p style={{ color: 'var(--color-text-2)', margin: '0 0 0.45rem' }}>{t('尚未指派', 'Not assigned')}</p>}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', marginBottom: '0.5rem' }}>
                      {stages.map((st, i) => (
                        <div key={st.setId} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 800, color: 'var(--color-text-2)', minWidth: 52 }}>{t('第 {n} 關', 'Stage {n}').replace('{n}', i + 1)}</span>
                          <span style={{ flex: '1 1 160px' }}>{st.title || st.setId}</span>
                          <Button variant="text" disabled={i === 0} onClick={() => updateActive(moveStageForLevel(cls, l.value, i, -1))} aria-label={t('往上移', 'Move up')}>↑</Button>
                          <Button variant="text" disabled={i === stages.length - 1} onClick={() => updateActive(moveStageForLevel(cls, l.value, i, 1))} aria-label={t('往下移', 'Move down')}>↓</Button>
                          <Button variant="text" onClick={() => updateActive(removeStageForLevel(cls, l.value, i))} aria-label={t('移除', 'Remove')}>✕</Button>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      <select
                        data-testid={`classroom-assign-${l.value}`}
                        value=""
                        onChange={(e) => {
                          const s = verseSets.find((x) => x.id === e.target.value);
                          if (s) updateActive(addStageForLevel(cls, l.value, { setId: s.id, title: s.title, version: classVersion }));
                        }}
                        style={{ ...input, flex: '1 1 200px', width: 'auto' }}
                      >
                        <option value="">{t('＋ 加入為下一關', '＋ Add as next stage')}</option>
                        {options.map((s) => <option key={s.id} value={s.id}>{s.title || s.id}</option>)}
                      </select>
                      <Button
                        variant={searchLevel === l.value ? 'primary' : 'secondary'}
                        data-testid={`classroom-search-${l.value}`}
                        aria-expanded={searchLevel === l.value}
                        onClick={() => setSearchLevel((cur) => (cur === l.value ? '' : l.value))}
                        icon={<Search size={18} />}
                      >{t('搜尋', 'Search')}</Button>
                      {stages.length > 1 && (
                        <>
                          <span style={{ fontWeight: 700 }}>{t('開放到', 'Open up to')}</span>
                          <select
                            data-testid={`classroom-open-${l.value}`}
                            value={path?.openCount || 0}
                            onChange={(e) => updateActive(setPathOpenCount(cls, l.value, Number(e.target.value)))}
                            style={{ ...input, flex: '0 1 170px', width: 'auto' }}
                          >
                            <option value={0}>{t('全部開放', 'All open')}</option>
                            {stages.map((st, i) => <option key={st.setId} value={i + 1}>{t('第 {n} 關', 'Stage {n}').replace('{n}', i + 1)}</option>)}
                          </select>
                        </>
                      )}
                    </div>
                    {searchLevel === l.value && (
                      <div style={{ marginTop: '0.5rem' }}>
                        <SearchPicker
                          autoFocus
                          testId={`classroom-search-picker-${l.value}`}
                          items={options.map((s) => ({ value: s.id, label: s.title || s.id, hint: [`${(s.verses || []).length} ${t('節', 'verses')}`, s.authorName].filter(Boolean).join(' · ') }))}
                          value=""
                          onChange={(id) => {
                            const s = verseSets.find((x) => x.id === id);
                            if (s) updateActive(addStageForLevel(cls, l.value, { setId: s.id, title: s.title, version: classVersion }));
                            setSearchLevel('');
                          }}
                          labels={{ placeholder: t('輸入經文組名稱或作者搜尋', 'Search by set name or author'), empty: t('找不到符合的經文組', 'No matching verse sets'), more: t('還有 {n} 組，請輸入更多字縮小範圍', '{n} more — type more to narrow it down') }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div style={card}>
            <h2 style={{ marginTop: 0 }}>{t('全班一起玩', 'Whole class together')}</h2>
            <p style={{ color: 'var(--color-text-2)' }}>{t('老師用這台平板（或投影）帶全班一起聽、一起唸這一週的經文。', 'Lead the whole class from this tablet (or a projector): listen and read this week’s verses together.')}</p>
            <Button
              data-testid="classroom-whole-class"
              disabled={!assignmentForLevel(cls, cls.level)}
              onClick={() => { const s = verseSets.find((x) => x.id === assignmentForLevel(cls, cls.level)?.setId); if (s) onWholeClass?.(s); }}
            >{t('開始全班一起玩', 'Start whole-class play')}</Button>
            {!assignmentForLevel(cls, cls.level) && <p style={{ color: 'var(--color-text-2)' }}>{t('先在上方指派一組經文。', 'Assign a verse set above first.')}</p>}
          </div>

          <div style={card}>
            <h2 style={{ marginTop: 0 }}>{t('老師區', 'Teacher')}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              <textarea style={{ ...input, minHeight: 70 }} value={namesText} onChange={(e) => setNamesText(e.target.value)} placeholder={t('加入學生名字，一行一個', 'Add student names, one per line')} />
              <select style={input} value={addLevel} onChange={(e) => setAddLevel(e.target.value)} data-testid="classroom-add-level">
                {CLASS_LEVELS.map((l) => <option key={l.value} value={l.value}>{levelLabel(t, l.value)}</option>)}
              </select>
              <Button variant="secondary" onClick={handleAddNames}>{t('加入學生', 'Add students')}</Button>
              {cls.students.map((s) => (
                <div key={s.name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', padding: '0.3rem 0', borderBottom: '1px solid var(--color-border)' }}>
                  {renaming?.name === s.name ? (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flex: '1 1 180px' }}>
                      <span>{s.avatar}</span>
                      <input
                        autoFocus
                        maxLength={30}
                        value={renaming.draft}
                        onChange={(e) => setRenaming({ ...renaming, draft: e.target.value })}
                        onKeyDown={(e) => { if (e.key === 'Enter') saveRename(); else if (e.key === 'Escape') setRenaming(null); }}
                        aria-label={t('新名字', 'New name')}
                        data-testid="classroom-rename-input"
                        style={{ ...input, padding: '0.35rem 0.6rem', flex: 1, minWidth: 140 }}
                      />
                      <Button size="sm" onClick={saveRename} data-testid="classroom-rename-save">{t('儲存', 'Save')}</Button>
                      <Button size="sm" variant="text" onClick={() => setRenaming(null)}>{t('取消', 'Cancel')}</Button>
                    </span>
                  ) : (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.1rem' }}>
                      <span>{s.avatar} {s.name}</span>
                      <IconButton label={t('改名字', 'Rename')} data-testid="classroom-rename" onClick={() => setRenaming({ name: s.name, draft: s.name })}><Pencil size={16} /></IconButton>
                    </span>
                  )}
                  <select
                    value={s.level || cls.level || 'lower'}
                    onChange={(e) => updateActive(setStudentLevel(cls, s.name, e.target.value))}
                    style={{ padding: '0.3rem', borderRadius: 8 }}
                    aria-label={s.name}
                  >
                    {CLASS_LEVELS.map((l) => <option key={l.value} value={l.value}>{levelLabel(t, l.value)}</option>)}
                  </select>
                  <span style={{ color: 'var(--color-text-2)' }}>{(() => { const p = pathForLevel(cls, s.level || cls.level); if (!p?.stages?.length) return ''; const sts = stageStatuses(p, cls.progress?.[s.name]?.completed || [], versesBySetId); if (sts.every((x) => x.complete)) return `${t('全部完成', 'All done')} 🎉 · `; const cur = currentStageIndex(sts, p.openCount); return cur >= 0 ? `${t('第 {n} 關', 'Stage {n}').replace('{n}', cur + 1)} · ` : ''; })()}{t('完成經文', 'Verses done')} {(cls.progress?.[s.name]?.completed?.length || 0)} {t('節', 'verses')} ⭐</span>
                  {cls.claims?.[s.name] && <Button variant="text" onClick={() => forceRelease(s.name)}>{t('釋放名字', 'Release name')}</Button>}
                  <IconButton label={t('移除學生', 'Remove student')} data-testid="classroom-remove-student" onClick={() => deleteStudent(s.name)} style={{ color: 'var(--color-danger)' }}><Trash2 size={18} /></IconButton>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
