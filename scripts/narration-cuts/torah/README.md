# 摩西五經：整段錄音切成一節一段

Melody Hwang 的 ESV 摩西五經錄在每週妥拉的組上（bucket `parasha-<key>-full@esv`），
一段一個錄音（209 段，一章或一章的一部分）。這裡找出每一節在錄音裡從幾秒到幾秒，
寫進 `public/narration/torah-esv.json`；App 在語言切換、今日經文等地方遇到摩西五經
的一節，就只播那一段（`src/lib/narrationClips.js` 的 `SECTION_NARRATIONS`）。

在一個工作資料夾裡（把這裡的檔案和 `../transcribe_chunked.py` 複製過去）：

1. `node prep.mjs` → `inventory.json`、`sec/<id>.mp3`（正在播的錄音）、`esv/<書>-<章>.json`（bolls ESV 經文）。
2. `./run_fw.sh` → `sec/<id>.fw.json`（faster-whisper small 聽寫，3 個同時跑，約 1.5 小時）。
3. `./run_rest.sh`：`align_sec.py` 找切點 → `check_sec.py` 每節單獨再聽一次 → 沒過的用
   `recheck_sec.py`（medium、beam 5）再聽一次。
4. `python3 build_sections.py <repo>/public/narration/torah-esv.json`：兩次都沒過的節記在 `x`，
   App 對那幾節用電腦語音。
5. `node add_analysis_sec.mjs <repo>/public/narration/torah-esv.json`：量每節的停頓（小小手用）。

2026-12-01：5,852 節中 5,710 節通過，142 節用電腦語音。錄音換掉（voiceId 變了）的段落
App 會自動不用舊時間，重跑那一段即可。
