// 使用手冊的內容（瑞爸 2026-11-27：中文介面看中文，其他語言看各自的翻譯；附截圖）。
// 只有繁中和英文兩份文字；简体由 scripts/manual/build-hans.mjs 用 OpenCC 轉成
// src/lib/manualHans.js（改了這裡的中文要重跑，test:lib 會檢查有沒有同步）。
//
// 每一段 section：{ id, icon, title, blocks }，blocks 依序是
//   { p }            段落
//   { list: [...] }  項目清單
//   { h3 }           小標題（搜尋會把小標題當成一個小段落）
//   { tip }          提示框
//   { shots: [...], caption }  截圖（public/manual/shots/<zh|en>/<名字>.jpg）
// 文字是 { zh, en }；**粗體** 會變成 <strong>。
// 截圖用 scripts/manual/shots.cjs 重拍（說明在檔案開頭）。

const Z = (zh, en) => ({ zh, en });

export const MANUAL_TITLE = Z('經文雨 使用手冊', 'VerseRain User Manual');
export const MANUAL_INTRO = Z(
  '經文雨（VerseRain）是一個把**聆聽、遊戲和陪伴**放在一起的背經 App。每天聽一節、玩一節，經文就像雨一樣，一點一滴落進心裡。免費使用，手機、平板、電腦都能玩，支援 20 多種語言和聖經譯本。',
  'VerseRain is a Scripture-memory app that brings **listening, games and community** together. Hear a verse, play a verse, every day — and let God’s word fall into your heart like rain. It is free, works on phones, tablets and computers, and supports more than 20 languages and Bible versions.',
);

export const MANUAL_SECTIONS = [
  {
    id: 'manual-tour', icon: 'Compass', title: Z('一、畫面導覽', '1. Getting around'),
    blocks: [
      { p: Z('畫面最下方有六個分頁，每一個都是一種用經文的方式：', 'The six tabs at the bottom of the screen are six ways to spend time with Scripture:') },
      { list: [
        Z('**今日**：今天的經文、聆聽、挑戰，從這裡開始。', '**Today**: today’s verse — listen to it or challenge it. Start here.'),
        Z('**經文組**：大家建立的經文組、主題經文、每週妥拉、經文書，還有你自己的經文組。', '**Sets**: verse sets made by everyone, topic verses, the weekly Torah portion, Bible books, and your own sets.'),
        Z('**園子**：每挑戰一節經文就種下一棵樹，看看自己的成長、連續天數和累積點數。', '**Garden**: every verse you challenge plants a tree. See your growth, your streak and your points.'),
        Z('**一起玩**：多人遊戲、主日學課室、讀經比賽和排行榜。', '**Play**: multiplayer games, the Sunday-school classroom, reading contests and leaderboards.'),
        Z('**地圖**：全世界誰在背經文，還有合作的商家和教會。', '**Map**: who is memorising Scripture around the world, plus partner shops and churches.'),
        Z('**我的**：設定、推薦朋友、折抵紀錄、使用手冊和意見回饋。', '**Me**: settings, inviting friends, your discounts, this manual and feedback.'),
      ] },
      { p: Z('左上角的 **版本** 可以隨時換聖經譯本；右上角 **登入／申請帳號** 後，成績、園子和累積點數才會存進你的帳號，換手機也不會不見。', 'Use **Version** at the top left to switch Bible versions any time. **Log in / Sign up** at the top right so your scores, garden and points are saved to your account and follow you to a new phone.') },
    ],
  },
  {
    id: 'manual-today', icon: 'Sun', title: Z('二、今日：每天從一節經文開始', '2. Today: start with one verse a day'),
    blocks: [
      { shots: ['today'], caption: Z('「今日」分頁：今天的經文，按「聆聽」或「挑戰這節」。', 'The Today tab: today’s verse, with Listen and Challenge.') },
      { list: [
        Z('**今天的經文**：每天換一節，背景是當天的插畫。', '**Today’s verse**: a new verse every day, on the day’s illustration.'),
        Z('**聆聽**：用經文雨的方式朗讀這節經文，字一句一句落下來。', '**Listen**: the verse is read aloud while its words fall like rain.'),
        Z('**挑戰這節**：馬上用遊戲背這一節（見第四章）。', '**Challenge**: memorise this verse with a game right away (see section 4).'),
        Z('**每週妥拉**：右上角的按鈕打開本週的妥拉經文段落。', '**Weekly Torah Portion**: the button at the top right opens this week’s portion.'),
        Z('往下還有：繼續上次聽到的經文組、下一步建議，以及 **話語甘霖**（每日經文、我的最愛、主題經文的連續播放）。', 'Further down: continue the set you were listening to, a suggested next step, and **Showers of the Word** — continuous play of the daily verse, your favourites and topic verses.'),
      ] },
      { tip: Z('右上角的 **🔥 連續 N 天** 是你連續來讀經的天數。每天聽完或挑戰完一節就會延續。', '**🔥 N-day streak** at the top right counts the days in a row you have spent with Scripture. Finish listening to or challenging one verse each day to keep it going.') },
    ],
  },
  {
    id: 'manual-listen', icon: 'Headphones', title: Z('三、聆聽經文', '3. Listening'),
    blocks: [
      { shots: ['listen'], caption: Z('聆聽畫面：經文像雨一樣落下，同時朗讀；下面一行是第二語言。', 'The listening screen: the words fall like rain as they are read; the line below is a second language.') },
      { list: [
        Z('**話語甘霖**：上方中間的日期按鈕可以切換「每日經文」、「本週妥拉」、「我的最愛」和各種主題經文。', '**Showers of the Word**: the date button at the top centre switches between the daily verse, this week’s Torah portion, your favourites and topic verses.'),
        Z('**雙語**：下方可以選第二種語言，一起顯示；「語言切換」按鈕可以改唸第二語言。', '**Two languages**: pick a second language at the bottom to show it too; the Switch language button switches the reading to the second language.'),
        Z('**播放方式**：可以設定播放多久後停止、字體大小，以及用電腦語音或真人錄音。', '**Play mode**: set how long to play, the text size, and whether to use the computer voice or a human recording.'),
        Z('**⚡ 邊聽邊挑戰**：聽到喜歡的經文，按 ⚡ 立刻挑戰這一節。', '**⚡ Challenge while listening**: hear a verse you like? Tap ⚡ to challenge it right away.'),
        Z('**親聲朗讀**：登入後可以按 🎙️ 錄下自己唸的經文，之後聽到的就是你自己的聲音，也可以分享給家人朋友。', '**Your own voice**: once logged in, tap 🎙️ to record yourself reading the verse. From then on you hear your own voice — and you can share it with family and friends.'),
        Z('把一節經文**聽完**，累積點數 +100（每天最多 20 節）。', 'Each verse you **listen to all the way through** adds 100 points (up to 20 verses a day).'),
      ] },
    ],
  },
  {
    id: 'manual-challenge', icon: 'Zap', title: Z('四、挑戰經文：三種遊戲', '4. Challenges: three games'),
    blocks: [
      { p: Z('在今日、經文組或聆聽畫面按 **⚡ 挑戰**，會先跳出設定視窗：選遊戲模式和難度，再按「開始挑戰」。', 'Tap **⚡ Challenge** on Today, in a verse set or while listening. A setup window opens: pick a game mode and a difficulty, then tap Start Challenge.') },
      { shots: ['setup', 'square'], caption: Z('左：挑戰設定（遊戲模式、難度）。右：九宮格，依經文順序點方塊。', 'Left: challenge setup (game mode and difficulty). Right: Square — tap the tiles in the verse’s order.') },
      { h3: Z('九宮格', 'Square') },
      { p: Z('經文切成幾個片段放在格子裡，**依照經文的順序**點下去。點錯會扣一顆愛心，卡住了可以按「提示」。越快完成，時間加成越高。', 'The verse is cut into pieces on the tiles. Tap them **in the verse’s order**. A wrong tap costs a heart; tap Hint if you are stuck. The faster you finish, the bigger the time bonus.') },
      { h3: Z('經文雨', 'Verse Rain') },
      { shots: ['rain'], caption: Z('經文雨：片段從天上落下，在落地前依序點到。', 'Verse Rain: the pieces fall from the sky — catch them in order before they land.') },
      { p: Z('經文片段像雨一樣從上面落下，在它們落地前，依照順序點到正確的那一塊。', 'Pieces of the verse fall like raindrops. Tap the right one, in order, before it hits the ground.') },
      { h3: Z('難度', 'Difficulty') },
      { p: Z('**入門、一般、進階、高手**：難度越高，句子切得越細（高手是一個詞一個詞），也越考驗你對經文的熟悉。', '**Easy, Normal, Hard, Expert**: the higher the level, the finer the verse is cut (Expert goes word by word) — and the better you need to know it.') },
      { tip: Z('每節經文旁的 **🏆 排行榜** 可以看到這節經文今天、30 天和歷史的最高分。生命用完就算挑戰失敗，不計分。', 'The **🏆 Leaderboard** next to each verse shows the best scores for that verse today, over 30 days and of all time. Running out of hearts ends the challenge with no score.') },
    ],
  },
  {
    id: 'manual-cards', icon: 'Layers', title: Z('五、字卡遊戲', '5. Word Cards'),
    blocks: [
      { shots: ['cards'], caption: Z('字卡遊戲：翻牌，把同一個字的兩種語言配成一對。', 'Word Cards: flip the cards and match the same word in two languages.') },
      { list: [
        Z('從這段經文挑出 **6 個常見的字詞**，翻牌把兩種語言（中文、英文、希伯來文、希臘文）配成一對。可以在挑戰設定裡選第二語言。', 'Six **common words** from the passage: flip the cards and match the pairs across two languages (Chinese, English, Hebrew, Greek). Pick the second language in the challenge setup.'),
        Z('**上面兩行是第一語言、下面兩行是第二語言**：從上面翻一張、再從下面找它的另一半。', '**The top two rows are your first language and the bottom two rows the second**: flip one card on top, then find its partner below.'),
        Z('用**日文、韓文、西班牙文、印尼文、馬來文、德文、法文、葡萄牙文、希臘文**聖經的人也能玩：上面是自己的語言，下面配英文、中文或希伯來文。', 'Reading a **Japanese, Korean, Spanish, Indonesian, Malay, German, French, Portuguese or Greek** Bible? You can play too: your language on top, matched with English, Chinese or Hebrew below.'),
        Z('卡住了就按右上角的**提示**：會翻開目前那張牌的另一半，但時間加 10 秒，而且這一對沒有基礎分（300 分）。', 'Stuck? Tap **Hint** at the top right to turn over the partner of the card you have open — it adds 10 seconds to your time, and that pair earns no base points (300).'),
        Z('連續配對成功有 **連擊加成**（×1.2、×1.5…）；翻牌時會唸出那個字，全部配完後點任何一張卡片，會把它和配對的那張一起唸出來（配對的牌會跳一下）。', 'Matching pairs in a row builds a **streak bonus** (×1.2, ×1.5…). Each card is read aloud as you flip it, and after the last pair you can tap any card to hear it together with its match — the matching card hops.'),
        Z('結束時顯示的是**總分**（含時間和翻錯的計算）。破了紀錄會出現「新紀錄」，點它就能看這段經文的**字卡排行榜**。', 'At the end you see your **total score** (time and misses included). Beat your best and a “New record” appears — tap it to see the **Word Cards leaderboard** for that passage.'),
        Z('經文組頁上的「字卡遊戲」會用整組經文的字詞來玩；「邀人對戰」也可以選字卡遊戲，跟朋友比好幾回合。', 'The Word Cards button on a set page uses words from the whole set, and Invite to a duel can be played as Word Cards too — several rounds against friends.'),
      ] },
    ],
  },
  {
    id: 'manual-sets', icon: 'Library', title: Z('六、經文組', '6. Verse sets'),
    blocks: [
      { shots: ['sets', 'set'], caption: Z('左：經文組列表。右：經文組頁——全部聆聽、字卡遊戲、邀人對戰、翻譯，每節都有聆聽和挑戰。', 'Left: the list of verse sets. Right: a set page — Listen to all, Word Cards, Invite to a duel, Translate, and Listen / Challenge for each verse.') },
      { list: [
        Z('**經文組** 是一組放在一起的經文，例如「約翰福音 核心經文」。可以依最新、標題或最受歡迎排序，也可以搜尋。', 'A **verse set** is a group of verses, such as “Core verses of John”. Sort by newest, title or popularity, or search.'),
        Z('上方還有 **我的經文組**、**每週妥拉** 和 **經文書**（整卷書一章一章讀）。點星星可以加到 **我的最愛**。', 'At the top you also find **My Custom Sets**, the **Weekly Torah Portion** and **Bible Books** (read a whole book chapter by chapter). Tap the star to add a set to **your favourites**.'),
        Z('經文組頁：**全部聆聽** 從第一節連續播放；**字卡遊戲**；**邀人對戰** 開一個房間跟朋友比賽；**翻譯** 把整組經文轉成另一種語言；🔗 分享給朋友。', 'On a set page: **Listen to all** plays from the first verse; **Word Cards**; **Invite to a duel** opens a room to play against friends; **Translate** turns the whole set into another language; 🔗 shares it.'),
        Z('**未通過優先排序** 會把你還沒通過的經文排在前面，方便複習。', '**Sort: needs practice first** puts the verses you have not passed yet at the top.'),
      ] },
    ],
  },
  {
    id: 'manual-create', icon: 'PencilLine', title: Z('七、建立自己的經文組', '7. Make your own verse set'),
    blocks: [
      { shots: ['editor'], caption: Z('建立新經文組：標題、簡介、背景圖片和音樂，再加入經文。', 'A new verse set: title, description, background picture and music, then the verses.') },
      { p: Z('主日學、小組、家庭或自己的靈修，都可以做一份專屬的經文組。需要先登入。', 'Make a set for Sunday school, your small group, your family or your own devotions. You need to be logged in.') },
      { list: [
        Z('到 **經文組 → 我的經文組**，按 **＋ 建立新經文組**，填上標題和簡介，選背景圖片和音樂（也可以上傳自己的）。', 'Go to **Sets → My Custom Sets**, tap **+ Create New Set**, add a title and description, and choose a background picture and music (or upload your own).'),
        Z('選書卷、輸入 **章:節**（例如 `3:16` 或 `6:9-13`），按 Enter，經文會自動抓進來。', 'Pick the book, type **chapter:verse** (e.g. `3:16` or `6:9-13`) and press Enter — the text is filled in for you.'),
        Z('經文很多時，用 **輸入出處批次匯入**，一次貼上好幾個出處。', 'Many verses? Use **Import by references** to paste several references at once.'),
        Z('每一節旁邊的 🎙️ 可以順手錄下自己的朗讀。最後按 **儲存經文組**，大家就能聆聽和挑戰。', 'The 🎙️ next to each verse records your own reading. Tap **Save Set** and everyone can listen to and challenge it.'),
        Z('想給說別種語言的人用？在經文組頁按 **翻譯**，選語言，系統會換成該語言的譯本，預覽後就能發佈。', 'Want to share it with speakers of another language? Tap **Translate** on the set page and pick a language: the set switches to that language’s Bible, and you can publish it after a preview.'),
      ] },
    ],
  },
  {
    id: 'manual-play', icon: 'Users', title: Z('八、一起玩', '8. Play together'),
    blocks: [
      { shots: ['play'], caption: Z('「一起玩」分頁：主日學課室、誰在玩、排行榜、讀經比賽和多人遊戲。', 'The Play tab: Sunday-school classroom, Who’s playing, Leaderboard, Reading contest and Multiplayer.') },
      { list: [
        Z('**邀人對戰**：在經文組頁按「邀人對戰」開房間，把連結或 QR code 傳給朋友。每個人都可以用**自己的語言**比同一段經文；也可以選字卡遊戲，比好幾回合。', '**Invite to a duel**: tap Invite to a duel on a set page and send the link or QR code. Everyone can play the same passage **in their own language**, and you can choose Word Cards for several rounds.'),
        Z('**多人遊戲（團隊）**：老師選隊伍數量建立房間，學生加入後選一隊，最後依隊伍平均分排名——很適合主日學和小組。', '**Multiplayer (teams)**: the teacher picks the number of teams and opens a room; students join a team, and teams are ranked by their average score — great for Sunday school and small groups.'),
        Z('**主日學課室**：老師建立班級、指派經文，學生用平板掃 QR code 加入。', '**Sunday-school classroom**: teachers create a class and assign verses; students join by scanning a QR code on a tablet.'),
        Z('**讀經比賽**：教會可以選一組經文，公告一段期間的比賽；讀完整組就能申請認證。', '**Reading contest**: a church picks a verse set and runs a contest for a set period; finish the whole set to apply for certification.'),
        Z('**排行榜**：今天、本月和歷史的成績，以及最受歡迎的經文組。', '**Leaderboard**: today’s, this month’s and all-time scores, plus the most popular sets.'),
      ] },
    ],
  },
  {
    id: 'manual-garden', icon: 'TreePine', title: Z('九、園子', '9. Your garden'),
    blocks: [
      { shots: ['garden'], caption: Z('「園子」分頁：連續天數、累積點數、栽種的樹和結的果子。', 'The Garden tab: your streak, points, trees planted and fruit.') },
      { list: [
        Z('每挑戰一節**新經文**，園子就長出一棵嫩芽；持續練習它會長大，通過了就變成大樹，創新高分就會結果子。', 'Each **new verse** you challenge sprouts a seedling. Keep practising and it grows; pass the verse and it becomes a full tree; set a new high score and it bears fruit.'),
        Z('**連續天數**：每天聽完或挑戰完一節就會延續；每連續 7 天送一張「恩典日」，漏掉一天會自動補上。', '**Streak**: listen to or challenge one verse each day to keep it going. Every 7 days in a row earns a “grace day” that covers a missed day for you.'),
        Z('**今日得分** 和 **累積點數** 的算法見下一章。', 'See the next section for how **Today’s score** and **Total points** work.'),
      ] },
    ],
  },
  {
    id: 'manual-score', icon: 'Trophy', title: Z('十、累積點數怎麼算？', '10. How are points counted?'),
    blocks: [
      { p: Z('累積點數跟著你的帳號走：登入後，每一次挑戰、聆聽和每天回來讀經都會累積；改暱稱不會影響累積點數。', 'Points belong to your account: once you are logged in, every challenge, every verse you listen to and every day you come back adds up. Changing your nickname does not affect them.') },
      { h3: Z('1. 每節經文，只算你最好的一次', '1. Each verse counts your best run') },
      { list: [
        Z('**第一次挑戰**一節經文：這一局得幾分，累積點數就加幾分。', '**First challenge** of a verse: your score is added in full.'),
        Z('**再挑戰同一節**：只加超過你自己紀錄的部分。例如紀錄 800 分、這次 950 分，就 +150；沒破紀錄就不加。', '**Playing the same verse again**: only the part above your own record is added. Record 800, this time 950: +150. No new record, nothing added.'),
        Z('**字卡遊戲**另外記一份紀錄，也是第一次全加、之後只加破紀錄的部分。', '**Word Cards** keeps its own record the same way: the first round counts in full, after that only what beats your Word Cards record.'),
        Z('挑戰失敗（生命用完）不計分。', 'A failed challenge (out of hearts) scores nothing.'),
      ] },
      { h3: Z('2. 每日登入', '2. Daily check-in') },
      { list: [
        Z('當天**聽完或挑戰完一節經文**，或玩完一局字卡遊戲，就算這天有登入（只打開 App 不算）。', '**Listen to or challenge one verse**, or finish a round of Word Cards, and the day counts as checked in (just opening the app does not).'),
        Z('連續登入的分數是 **1000、1100、1200…最高 2000**，第 12 天再從 1000 開始。依台灣時間午夜換日。', 'Consecutive days earn **1000, 1100, 1200… up to 2000**, then start again at 1000 on day 12. Days change at midnight Taiwan time.'),
      ] },
      { h3: Z('3. 聆聽與推薦朋友', '3. Listening and inviting friends') },
      { list: [
        Z('把一節經文聽完 **+100**，同一節一天算一次，一天最多 20 節。', 'Each verse you listen to all the way through: **+100**, once per verse per day, up to 20 verses a day.'),
        Z('朋友用你的推薦碼加入，並第一次通過一節經文，你的累積點數 **+5000**（每位朋友一次）。', 'When a friend joins with your referral code and passes their first verse, you get **+5000** (once per friend).'),
        Z('個人 PK 房間的成績跟單人挑戰一樣計入；團隊賽是課堂當場的比賽，不計入。', 'Solo duel rooms count like single-player challenges; team games are live classroom events and do not count.'),
      ] },
      { h3: Z('4. 今日得分與折抵', '4. Today’s score and discounts') },
      { list: [
        Z('園子上方的 **今日得分**，就是今天新增的累積點數，會分成挑戰、字卡遊戲、每日登入、聆聽和推薦幾項。', '**Today’s score** at the top of the garden is what you added today, broken down into challenges, Word Cards, check-in, listening and referrals.'),
        Z('點數可以在合作商家換取小額消費折扣，實際折扣以產生折扣券時畫面上顯示的為準；每張最多折 NT$200、每人每月最多 NT$500。', 'Points can be used for small discounts at partner shops; the discount shown when you create the coupon is what applies. Each coupon is capped at NT$200 and each player at NT$500 a month.'),
        Z('點數是遊戲內無償取得的促銷折抵權益，無現金價值、不可兌換現金、不可轉讓或轉售。', 'Points are a free in-game promotional benefit: they have no cash value and cannot be exchanged for cash, transferred or resold.'),
        Z('沒登入只會上排行榜（依暱稱），不會累積點數；登入後從那一刻開始累積。', 'Without logging in you only appear on the leaderboard (by nickname) and earn no points; they start adding up from the moment you log in.'),
      ] },
    ],
  },
  {
    id: 'manual-map', icon: 'Map', title: Z('十一、地圖：誰在玩', '11. Map: who’s playing'),
    blocks: [
      { shots: ['map'], caption: Z('「地圖」分頁的 3D 地球：每個光點都是一位正在背經文的玩家。', 'The 3D globe on the Map tab: every dot is someone memorising Scripture.') },
      { list: [
        Z('可以在 **2D 地圖** 和 **3D 地球** 之間切換；點標記看玩家成績，**雙擊遊戲房間就能直接加入**。', 'Switch between the **2D map** and the **3D globe**. Tap a marker to see a player’s scores; **double-tap a game room to join it**.'),
        Z('地圖上也有合作的 **商家** 和 **教會／機構**；商家和教會可以在「我的」頁登記。', 'Partner **shops** and **churches / organisations** are on the map too; they can register from the Me tab.'),
      ] },
    ],
  },
  {
    id: 'manual-parasha', icon: 'Scroll', title: Z('十二、每週妥拉', '12. Weekly Torah portion'),
    blocks: [
      { shots: ['parasha'], caption: Z('每週妥拉：本週的段落，可以聆聽全文或背記憶金句。', 'The weekly Torah portion: listen to the whole reading or memorise its key verses.') },
      { p: Z('跟著猶太會堂每週讀的妥拉段落讀經。可以 **聆聽全文**，或用 **記憶金句** 背其中的重點經文；左右箭頭可以看前後幾週。在設定裡也可以開啟每週推播。', 'Read along with the Torah portion read in synagogues each week. **Listen to the whole reading** or use **Memorise key verses**; the arrows move to earlier or later weeks. You can also turn on a weekly push notification in Settings.') },
    ],
  },
  {
    id: 'manual-settings', icon: 'Settings', title: Z('十三、設定與「我的」', '13. Settings and the Me tab'),
    blocks: [
      { shots: ['settings'], caption: Z('設定：介面語言、聖經譯本、推播和長輩模式。', 'Settings: app language, Bible version, notifications and large-text mode.') },
      { list: [
        Z('**介面語言** 和 **聖經譯本** 可以分開選，例如介面用中文、經文用英文 ESV。', 'Choose the **app language** and the **Bible version** separately — for example English buttons with a Chinese Bible.'),
        Z('**每日經文推播**：每天早上 7 點收到今天的經文。', '**Daily verse push**: get today’s verse on your phone at 7 am.'),
        Z('**長輩模式**：字和按鈕放大、畫面比較安靜、朗讀慢一點。', '**Large-text mode**: bigger text and buttons, a calmer screen and slower reading.'),
        Z('「我的」頁還有 **推薦朋友**、**贊助者與我的折抵**、**登記商家／教會**，以及 **回報問題／許願**——遇到問題或想要新功能，可以附上文字和截圖告訴我們，我們每天都會看。', 'The Me tab also has **Invite friends**, **Sponsors & my discounts**, **Register a shop / church** and **Report a problem / Make a wish** — tell us about a problem or an idea, with screenshots if you like; we read them every day.'),
      ] },
    ],
  },
];

// 每種介面語言看哪一份：繁中看繁中，简中看简体，英文看英文；其他介面語言看各自的
// 翻譯（src/lib/manualI18n/<lang>.js，以英文原文為 key，用到才下載），還沒有翻譯的看英文。
export const MANUAL_LANGS = ['he', 'fa', 'ar', 'ja', 'ko', 'es', 'tr', 'de', 'my', 'vi', 'id', 'ms', 'pt', 'fr', 'ru', 'hi', 'km'];
export const MANUAL_RTL = ['he', 'fa', 'ar'];
export function manualLangFor(uiLang) {
  if (uiLang === 'zh') return 'zh';
  if (uiLang === 'cuvs') return 'hans';
  if (MANUAL_LANGS.includes(uiLang)) return uiLang;
  return 'en';
}

// 所有英文字串（翻譯檔的 key，給測試用）。
export function manualEnStrings() {
  const out = [MANUAL_TITLE.en, MANUAL_INTRO.en];
  const add = (x) => { if (x && typeof x === 'object' && typeof x.en === 'string') out.push(x.en); };
  for (const s of MANUAL_SECTIONS) {
    add(s.title);
    for (const b of s.blocks) {
      add(b.p); add(b.h3); add(b.tip); add(b.caption);
      (b.list || []).forEach(add);
    }
  }
  return out;
}

// 所有中文字串（給 build-hans 和測試用）。
export function manualZhStrings() {
  const out = [MANUAL_TITLE.zh, MANUAL_INTRO.zh];
  const add = (x) => { if (x && typeof x === 'object' && typeof x.zh === 'string') out.push(x.zh); };
  for (const s of MANUAL_SECTIONS) {
    add(s.title);
    for (const b of s.blocks) {
      add(b.p); add(b.h3); add(b.tip); add(b.caption);
      (b.list || []).forEach(add);
    }
  }
  return out;
}
