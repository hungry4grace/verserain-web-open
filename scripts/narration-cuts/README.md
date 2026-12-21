# 經文書：整篇錄音切成一節一段

Melody Hwang 的 ESV 詩篇是一篇一個錄音（存在舊的 `psalms-book-i…v-esv` 組）。
這裡的工具找出每一節在錄音裡從幾秒到幾秒，寫進
`public/narration/psalms-esv.json`；App 播一節時只播那一段
（`src/lib/narrationClips.js`）。錄音本身不搬、不複製。

在一個工作資料夾（例如 cache/scratch/align）裡：

1. `index.json`：每篇的 bucket / reference / voiceId（從
   `/sets/verse-voices?setId=psalms-book-<i..v>-esv` 讀），`books.json`：
   `scripts/.verse-books.json`（`node scripts/build-verse-books.mjs` 產生）。
2. 下載每篇正在播的檔案 `/sets/voice-file?...` 成 `psNNN.mp3`
   （請求要帶瀏覽器 User-Agent）。
3. `/usr/bin/python3 transcribe_chunked.py psNNN.mp3 small` → `psNNN.fw.json`
   （faster-whisper，在停頓處切成約 20 秒一段、篇名單獨一段再聽寫。整段
   一次聽寫時，whisper 常把篇名後面整整 30 秒漏掉——詩篇 24、37、72、106、
   138 都中過；whisper.cpp 也一樣，別用）。
4. `python3 align.py 1 2 … 150` → `cuts/psNNN.json`：用字對字比對找出每節的
   第一個字，再把切點放在那附近最長的停頓裡、聲音出現前 0.25 秒。
5. `/usr/bin/python3 check.py 1 2 … 150`：把每一節的片段單獨再聽寫一次，
   開頭幾個字、結尾幾個字要對得上 → `cuts/psNNN.check.json`。
6. 沒通過的節，把 check.json 裡聽到的字和經文對一對：只是聽錯字（「almost
   high」＝「O Most High」）而切點正確的，記到 `reviewed.json`
   （本次 15 節：9:2、18:5、18:26、26:7、45:14、48:6、50:16、78:63、83:7、
   105:12、107:23、114:5、119:122、148:9、150:4；50:16 是檢查時漏聽後半句，
   整篇逐字稿確認片段完整）。
7. `python3 build_times.py <repo>/public/narration/psalms-esv.json`：只收
   每節都通過的篇。
8. 最後在工作資料夾跑 `node <repo>/scripts/narration-cuts/add_analysis.mjs
   <repo>/public/narration/psalms-esv.json`：用 App 同一套 analyzePcm 量每段的
   起聲、收聲和停頓，小小手才會跟著真正的停頓走（沒有它，小小手用估的，
   會把節尾的空白也算進去，慢上將近一秒）。

其他書：腳本預設詩篇（`psNNN`、`psalm-NNN-esv`）；箴言用 `FILE=pr SETP=proverbs`、雅歌用
`FILE=ss SETP=song`（align.py / check.py / build_times.py / add_analysis.mjs 都吃這兩個
環境變數），輸出 `public/narration/proverbs-esv.json`、`song-esv.json`。
箴言錄音用 `node scripts/upload-psalm-voices.mjs <資料夾> --book proverbs` 上傳到各章自己的組。

錄音換掉（voiceId 變了）時 App 會自動不用舊時間，重跑這篇即可。
