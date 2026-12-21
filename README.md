# VerseRain（經文雨）— Web App

[繁體中文](#繁體中文) | [English](#english)

---

## 繁體中文

VerseRain（經文雨）是一款互動式背經網頁遊戲：經文詞句會像雨一樣落下，玩家依正確順序點擊拼出完整經文。

這個儲存庫是從 `verserain-web` 整理出來的**乾淨、輕量公開版**，移除了舊的歷史紀錄、私密金鑰與使用者資料，方便社群夥伴安心參與及嘗試新點子。

### 快速開始

需要安裝 **Node.js 20+**。

```bash
npm install
npm run dev
```

打開終端機顯示的本機網址（通常是 `http://localhost:5173`）。

> 你**不需要**任何 API 金鑰或 `.env.local` 就能在本機執行遊戲與測試介面想法。公有領域譯本（例如和合本 CUV、KJV）可直接開箱使用。

### 執行測試與建置

```bash
npm run build       # 正式建置（輸出至 dist/）
npm run test:lib    # 核心函式庫與經文斷句測試
npm run test:ui     # UI 工具測試
npm run test:api    # API 工具測試
npm run test:party  # 即時連線伺服器測試
npm run lint        # ESLint 程式碼檢查
```

### 選填的環境變數

只有在需要本機測試後端 API 或管理員功能時，才需要將 `.env.example` 複製為 `.env.local`。**請絕對不要提交 `.env.local`。**

### 內容說明

- **經文資料：** 已包含公有領域譯本（例如 KJV、和合本 CUV）。原本內建的 ESV 與 NIV 檔案（`src/verses_esv.js`、`src/verses_niv.js`、`src/verses_proverbs_niv.js`）因授權尚未確認，已先改為空檔案。
- **會員與管理員名單：** `src/premiumEmails.js` 已清空；管理員 Email 改由環境變數（`ADMIN_EMAILS`、`VITE_ADMIN_EMAILS`、`VITE_SUPER_ADMIN_EMAILS`）設定，不再寫死於程式碼中。
- **內建套件：** `contrib/semantic-scripture-segmenter/` 已直接內建於本專案，並保留其原本的授權條款。

### 參與貢獻

第一次用 GitHub 嗎？歡迎你！請參考 [CONTRIBUTING.md](./CONTRIBUTING.md) 的 5 步驟中文指南，安全地用 Pull Request 嘗試你的想法。

### 授權條款

本專案採用 [MIT License](./LICENSE)。`contrib/semantic-scripture-segmenter/` 中的第三方程式碼保留其原有授權。

### 聯絡我們

有任何問題或建議，歡迎寫信至 `hungry4grace@gmail.com`。

---

## English

VerseRain is an interactive Bible verse memorization web app where words rain down and players tap them in order to build each verse.

This repository is a clean, lightweight snapshot of the web app (`verserain-web`) prepared for community contributors — with no legacy history, no private credentials, and no user data.

### Quick Start

Requires **Node.js 20+**.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

> You do **not** need any API keys or `.env.local` to run the game and experiment with UI ideas. Public-domain translations (such as KJV and CUV) work out of the box.

### Running Tests & Builds

```bash
npm run build       # Production build (outputs to dist/)
npm run test:lib    # Core library & phrase-splitting tests
npm run test:ui     # UI helper tests
npm run test:api    # API helper tests
npm run test:party  # Realtime server tests
npm run lint        # ESLint
```

### Optional Environment Variables

Copy `.env.example` to `.env.local` only if you are testing optional API/admin features locally. **Never commit `.env.local`.**

### Notes on Included Content

- **Scripture texts:** Public-domain texts (such as KJV and CUV) are included. Bundled ESV and NIV data files (`src/verses_esv.js`, `src/verses_niv.js`, `src/verses_proverbs_niv.js`) are intentionally replaced with empty stubs pending licensing confirmation.
- **Member & admin lists:** `src/premiumEmails.js` is intentionally empty. Admin emails are configured via environment variables (`ADMIN_EMAILS`, `VITE_ADMIN_EMAILS`, `VITE_SUPER_ADMIN_EMAILS`), never hardcoded in source code.
- **Bundled package:** `contrib/semantic-scripture-segmenter/` is included directly inside this repo under its own license.

### Contributing

New to GitHub? Welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) for a friendly 5-step guide to trying out ideas safely with Pull Requests.

### License

Released under the [MIT License](./LICENSE). Bundled third-party code in `contrib/semantic-scripture-segmenter/` keeps its own license.

### Contact

Questions or feedback? Reach out at `hungry4grace@gmail.com`.
