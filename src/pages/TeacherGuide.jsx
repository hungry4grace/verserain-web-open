// 說明書 for Sunday-school teachers: a short letter plus illustrated steps
// for running one class — create the class, assign verses, children join by
// QR and tap their name, listen + read-along, play, stars, end class.
// Opened from the 課室 header; printable for teachers who want paper.
// Every string goes through a literal t() call so check:i18n can audit it.
import { Button } from '../ui';

const card = { border: '1px solid var(--color-border)', borderRadius: 14, overflow: 'hidden' };
const body = { margin: 0, lineHeight: 1.75, color: 'var(--color-text-2)' };

function Step({ img, title, children }) {
  return (
    <section style={card}>
      <img src={img} alt="" style={{ width: '100%', height: 'auto', display: 'block' }} loading="lazy" />
      <div style={{ padding: '1rem 1.2rem 1.2rem' }}>
        <h3 style={{ margin: '0 0 0.5rem' }}>{title}</h3>
        <p style={body}>{children}</p>
      </div>
    </section>
  );
}

function Tip({ title, children }) {
  return (
    <div style={{ border: '1px solid var(--color-border)', borderRadius: 12, padding: '0.9rem 1rem' }}>
      <b>{title}</b>
      <p style={{ margin: '0.4rem 0 0', lineHeight: 1.7, color: 'var(--color-text-2)' }}>{children}</p>
    </div>
  );
}

export default function TeacherGuide({ t, onClose }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 4000, background: 'rgba(15,23,42,0.65)', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', overflowY: 'auto', padding: '1rem' }} onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div style={{ background: 'var(--color-surface)', color: 'var(--color-text)', borderRadius: 18, maxWidth: 860, width: '100%', margin: '1rem auto', padding: 'clamp(1.2rem, 4vw, 2.4rem)', boxShadow: '0 24px 60px rgba(0,0,0,0.35)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0, fontSize: 'clamp(1.4rem, 3.5vw, 2rem)' }}>📖 {t('主日學老師說明書', 'Sunday-School Teacher Guide')}</h2>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button variant="secondary" onClick={() => window.print()}>{t('列印', 'Print')}</Button>
            <Button variant="secondary" onClick={onClose} data-testid="guide-close">{t('關閉', 'Close')}</Button>
          </div>
        </div>

        <div style={{ background: 'var(--color-warning-soft)', borderRadius: 14, padding: '1.1rem 1.2rem', marginTop: '1.1rem', lineHeight: 1.75 }}>
          <h3 style={{ marginTop: 0 }}>✉️ {t('給主日學老師的一封信', 'A letter to Sunday-school teachers')}</h3>
          <p>{t('親愛的主日學老師，謝謝您帶孩子走進神的話語。VerseRain 經文雨把背經變成一場溫柔的雨：孩子先聽經文一句一句落下，再動手把經文一塊一塊拼回來，在遊戲裡不知不覺就把經文藏在心裡了。', 'Dear Sunday-school teacher, thank you for leading children into God’s Word. VerseRain turns memorizing into a gentle rain: children first listen as the verses fall phrase by phrase, then piece the verse back together block by block — and before they know it, the verse is hidden in their hearts.')}</p>
          <p>{t('您不需要很懂科技：建立一次班級、選好這週的經文，之後孩子掃 QR code、點自己的名字就能開始。孩子不用帳號，錄音只留在平板，星星只記在班級裡。願這份說明書陪您輕鬆帶完第一堂課。', 'You do not need to be tech-savvy: set up your class once, pick this week’s verses, and from then on children scan the QR code, tap their name, and begin. Children need no accounts, recordings stay on the tablet, and stars stay in the classroom. May this guide make your first lesson easy.')}</p>
          <p style={{ marginBottom: 0, fontWeight: 700 }}>{t('VerseRain 經文雨 敬上', 'From the VerseRain team')}</p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4rem', marginTop: '1.4rem' }}>
          <Step img="/guide/step1.jpg" title={t('第一步：建立你的班級', 'Step 1: Create your class')}>
            {t('用老師自己的帳號登入（登入的人就是主日學老師），在課室按「建立班級」，輸入班級名稱、全班學生名字（一行一個）和程度（初級班／成長班／進深班）。之後在任何裝置登入，都看得到自己的班級；也可以開不只一個班，用課室上方的按鈕切換。', 'Sign in with your own account (whoever signs in is the teacher), then in the Classroom tap “Create a class” and enter the class name, every student’s name (one per line), and the level (Beginner / Growing / Advanced). Your classes follow your account on any device, and you can run more than one class and switch between them at the top of the Classroom.')}
          </Step>
          <Step img="/guide/step-assign.jpg" title={t('第二步：指派經文，選好班級語言', 'Step 2: Assign verses and pick the class language')}>
            {t('在「指派經文（依程度）」幫每個程度排一條「經文路」：選好經文組按「＋加入為下一關」，一關一關排下去（清單只會列出這個班級語言的經文組；同一個班可以有不同程度，各走各的路）。關卡順序可以上下調整，「開放到」可以先只開前幾關。學生把一關的經文全部玩完，下一關自動打開，不必等老師。再到班級碼下方的「⚙️ 班級設定」選好「這個班的語言」（例如繁注：每個字旁有注音；繁拼：拼音在字上方），全班學生就會用這個語言，不用逐一設定。', 'Under “Assign verses (by level)”, build a verse path for each level: pick a set and tap “＋ Add as next stage”, stage by stage (the list only shows sets in the class’s language, and a class with mixed levels can have a different path per level). You can reorder stages, and “Open up to” can hold the path at the first few stages for now. When a student finishes every verse in a stage, the next stage opens by itself — no need to wait for the teacher. Then, in “⚙️ Class settings” under the class code, set “Class language” (for example 繁注 puts Bopomofo beside every character; 繁拼 puts pinyin above) and every student will use that language automatically.')}
          </Step>
          <Step img="/guide/step2.jpg" title={t('第三步：學生掃碼，點自己的名字', 'Step 3: Students scan and tap their name')}>
            {t('把課室裡的 QR code 投影出來或印在桌上，學生用平板掃描就自動加入；也可以輸入六個字的班級碼。孩子點自己的名字（大圖像＋大字）就開始，不需要電郵或密碼。同一個名字被別台平板使用時會顯示「使用中」，老師可以在老師區按「釋放名字」。要換人時，孩子按自己首頁的「離開」回到選名字；在選名字的畫面按「離開班級」，這台平板就退出班級（之後重新掃碼就好）。', 'Show the class QR code on a screen or print it for the table — students scan it with their tablet to join automatically, or type the six-letter class code. Each child taps their own name (big picture, big letters) to start: no email, no password. If a name is already used on another tablet it shows “In use”; teachers can release it from the teacher area. To switch children, tap “Leave” on the child’s home page to go back to the name list; on the name list, “Leave class” takes this tablet out of the class (scan again to rejoin).')}
          </Step>
          <Step img="/guide/step3.jpg" title={t('第四步：先聆聽，再跟著唸', 'Step 4: Listen first, then read along')}>
            {t('學生首頁上方是「我的路」：⭐ 是完成了的關卡、📖 是現在這一關、🔒 是還沒打開的。按「聆聽」，經文會以大字落下，只有老師設定的那個語言。語言由老師決定，但標注可以讓孩子自己選：首頁的「注音／拼音／無標注」大按鈕按了就換，平板會記住這個孩子的選擇；識字多的孩子可以自己拿掉標注讀原文。有老師或作者的真人錄音會先播錄音，沒有才用電腦語音。聽完按麥克風「跟著唸」，孩子錄下自己唸經文的聲音可以馬上回播、可以重錄；錄音只存在這台平板，不會上傳，請放心。', 'At the top of the student home is “My path”: ⭐ means a finished stage, 📖 is the stage they are on, and 🔒 is still closed. Tap “Listen”: the verses fall in large letters, in the teacher’s language only. The language is the teacher’s choice, but the pronunciation marks are the child’s: the big “Zhuyin / Pinyin / No marks” buttons on the home switch them right away, and the tablet remembers each child’s choice — children who read well can drop the marks and read the plain text. A real person’s recording (the teacher’s or the author’s) plays first; the computer voice is the fallback. Then tap the microphone “Read along” — children record themselves reading and hear it back right away, and can re-record. Recordings stay on that tablet and are never uploaded.')}
          </Step>
          <Step img="/guide/step4.jpg" title={t('第五步：玩遊戲，把經文拼回來', 'Step 5: Play the game and piece the verse together')}>
            {t('按「玩遊戲」，依序點正確的字塊把整節經文拼完。卡住了按「提示」亮出下一塊；太難就按「跳過」到下一節（跳過不給星，之後可以再練）。每完成一節，孩子的名字旁就多一顆星；一關的經文全部完成，這一關打⭐、下一關自動打開。完成了的關卡隨時可以回去複習。遊戲結束畫面只會留下分數和再玩一次，不會叫孩子申請帳號。想全班一起玩，用老師的平板或投影按「開始全班一起玩」。', 'Tap “Play” and tap the correct word blocks in order to rebuild the verse. Stuck? “Hint” lights up the next block. Too hard? “Skip” moves to the next verse (no star for a skip — they can practise it later). Every finished verse earns the child a star; when every verse in a stage is finished, that stage earns its ⭐ and the next stage opens on its own. Finished stages can be replayed any time for review. The game-over screen keeps just the score and play-again — children are never asked to sign up. For the whole class together, use “Start whole-class play” on the teacher’s tablet or projector.')}
          </Step>
        </div>

        <h3 style={{ marginTop: '1.6rem' }}>💡 {t('小提示', 'Good to know')}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.8rem' }}>
          <Tip title={t('沒有聲音', 'No sound')}>
            {t('先檢查平板的靜音開關和音量。朗讀用裝置內建語音，不需要網路。', 'Check the tablet’s mute switch and volume first. Reading uses the device’s built-in voice and needs no internet.')}
          </Tip>
          <Tip title={t('網路不穩', 'Unsteady internet')}>
            {t('先在有 Wi-Fi 的地方開過一次課室，經文組會先快取下來，之後離線也能聆聽和玩。', 'Open the classroom once on Wi-Fi so the verse sets are cached; listening and playing then work offline.')}
          </Tip>
          <Tip title={t('看全班進度', 'Seeing everyone’s progress')}>
            {t('課室名單會顯示每個孩子走到第幾關、完成幾節（例如「第 3 關 · 完成 12 節 ⭐」，全部完成會顯示 🎉），資料大約每 30 秒自動更新。學生的星星和完成節數記在課室的老師區，不會算進老師的個人成績。學生的成績屬於孩子，不屬於老師的帳號。', 'The class list shows which stage each child has reached and how many verses they have finished (for example “Stage 3 · 12 verses ⭐”, or 🎉 when the whole path is done), refreshing about every 30 seconds. Stars and finished verses live in the classroom’s teacher area. They never count toward the teacher’s personal points — the children’s record belongs to the children.')}
          </Tip>
          <Tip title={t('全班一起玩的設定', 'Whole-class play settings')}>
            {t('開始播放前的「播放方式」可以選第二語言（不需要就選「沒有」）、背景音樂和音量。投影給全班看時選「沒有」，畫面就只有一種語言，最乾淨。', 'Before playback, the play options let you choose a second language (pick “None” if you do not want one), the background music, and its volume. When projecting for the whole class, “None” keeps the screen to a single language — the cleanest view.')}
          </Tip>
          <Tip title={t('看誰在上課', 'Seeing who is in class')}>
            {t('課室上方的燈會顯示現在有幾台學生平板在線（🟢 上課中）。孩子掃碼點了名字，平板就會自己報到；下課後燈會熄掉。', 'The light at the top of the classroom shows how many student tablets are online right now (🟢 in class). When a child scans and taps their name, the tablet checks itself in; after class ends, the light goes out.')}
          </Tip>
          <Tip title={t('改名、改語言、刪除班級', 'Rename, change language, delete')}>
            {t('在班級碼下方的「⚙️ 班級設定」，可以改班級名稱、改這個班的語言，或刪除這個班。刪除後老師和學生都看不到這個班，在線的學生平板會自動登出。', 'In “⚙️ Class settings” under the class code you can rename the class, change its language, or delete it. A deleted class disappears for you and the students, and tablets still in it sign out.')}
          </Tip>
          <Tip title={t('下課與下一班', 'Ending class')}>
            {t('老師按「下課（結束這次使用）」，所有學生平板會在幾秒內登出、回到開始畫面，名字也全部釋放。下一班重新掃 QR code 就好，星星和進度不會消失。只有一台平板要先走，在選名字的畫面按「離開班級」就好，不影響其他人。', 'When the teacher taps “End class”, every student tablet signs out within a few seconds and returns to the start screen, and all names are freed. The next class just scans the QR code again; stars and progress are kept. If just one tablet needs to leave early, tap “Leave class” on its name list — the others are not affected.')}
          </Tip>
        </div>

        <div style={{ textAlign: 'center', marginTop: '1.6rem' }}>
          <Button onClick={onClose}>{t('開始帶孩子玩', 'Start playing with the children')}</Button>
        </div>
      </div>
    </div>
  );
}
