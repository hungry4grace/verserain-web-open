# 參與貢獻 VerseRain（經文雨） / Contributing to VerseRain

[繁體中文](#繁體中文) | [English](#english)

---

## 繁體中文

歡迎你！你不需要是 GitHub 高手也能一起貢獻。你所有的嘗試都會先發生在**你自己的副本**裡，所以**絕對不會**弄壞原本的網站。

### 5 步驟上手（Fork → 分支 → Pull Request）

1. **Fork 專案**
   點擊這個 GitHub 頁面右上角的 **Fork** 按鈕，建立一份屬於你自己的副本。

2. **下載（Clone）你的副本並安裝套件**
   ```bash
   git clone https://github.com/<你的GitHub帳號>/verserain-web-open.git
   cd verserain-web-open
   npm install
   ```

3. **為你的想法建立一個新分支**
   ```bash
   git checkout -b my-cool-idea
   ```

4. **修改內容並在電腦上測試**
   ```bash
   npm run dev
   ```
   打開終端機顯示的網址（通常是 `http://localhost:5173`）測試。覺得不錯之後，執行：
   ```bash
   npm run build
   ```
   確認沒有錯誤訊息。

5. **推送分支並提出 Pull Request（PR）**
   ```bash
   git add .
   git commit -m "說明你做了什麼修改"
   git push -u origin my-cool-idea
   ```
   接著打開 GitHub 上你自己的 Fork 頁面，點擊 **Compare & pull request** 即可送出。

### 小提醒

- **友善又安全地實驗：** 在程式碼、註解和 PR 討論中保持互相尊重。
- **不要上傳機密或個人資料：** 請勿提交 `.env.local`、API 金鑰、密碼、私鑰，或是包含真實姓名／Email 的 CSV 或表格檔案。
- **一次一個小改動最棒：** 每個 Pull Request 只放一個想法或修正，會更容易審查與合併。
- **不用怕弄壞東西：** 所有 Pull Request 都會先經過審核，才會合併到 `main`。

祝你玩得開心、盡情創作！

---

## English

Welcome! You don't need to be a GitHub expert to contribute. Everything you try happens in your own copy first, so you **cannot** break the main site.

### 5-Step Workflow (Fork → Branch → Pull Request)

1. **Fork the repo**
   Click the **Fork** button at the top right of this GitHub page to create your own personal copy.

2. **Clone your fork and install**
   ```bash
   git clone https://github.com/<your-username>/verserain-web-open.git
   cd verserain-web-open
   npm install
   ```

3. **Create a branch for your idea**
   ```bash
   git checkout -b my-cool-idea
   ```

4. **Make your change and test it locally**
   ```bash
   npm run dev
   ```
   When it looks good, run:
   ```bash
   npm run build
   ```

5. **Push your branch and open a Pull Request**
   ```bash
   git add .
   git commit -m "Describe what you tried"
   git push -u origin my-cool-idea
   ```
   Then open your fork on GitHub and click **Compare & pull request**.

### Ground Rules

- **Keep experiments safe & kind:** Be respectful in code, comments, and PR discussions.
- **Never commit secrets or personal data:** Do not commit `.env.local`, API keys, passwords, private keys, or spreadsheets/CSVs with real people's emails or names.
- **Small PRs are great:** One idea or fix per Pull Request makes it much easier to review and merge.
- **Don't worry about breaking things:** Pull Requests are reviewed before anything merges into `main`.

Have fun exploring and building!
