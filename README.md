# VerseRain (經文雨) — Web App

VerseRain is an interactive Bible verse memorization web app where words rain down and players tap them in order to build each verse.

This repository is a clean, lightweight snapshot of the web app (`verserain-web`) prepared for community contributors — with no legacy history, no private credentials, and no user data.

## Quick Start

Requires **Node.js 20+**.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

> You do **not** need any API keys or `.env.local` to run the game and experiment with UI ideas. Public-domain translations (such as KJV and CUV) work out of the box.

## Running Tests & Builds

```bash
npm run build       # Production build (outputs to dist/)
npm run test:lib    # Core library & phrase-splitting tests
npm run test:ui     # UI helper tests
npm run test:api    # API helper tests
npm run test:party  # Realtime server tests
npm run lint        # ESLint
```

## Optional Environment Variables

Copy `.env.example` to `.env.local` only if you are testing optional API/admin features locally. **Never commit `.env.local`.**

## Notes on Included Content

- **Scripture texts:** Public-domain texts (such as KJV and CUV) are included. Bundled ESV and NIV data files (`src/verses_esv.js`, `src/verses_niv.js`, `src/verses_proverbs_niv.js`) are intentionally replaced with empty stubs pending licensing confirmation.
- **Member & admin lists:** `src/premiumEmails.js` is intentionally empty. Admin emails are configured via environment variables (`ADMIN_EMAILS`, `VITE_ADMIN_EMAILS`, `VITE_SUPER_ADMIN_EMAILS`), never hardcoded in source code.
- **Bundled package:** `contrib/semantic-scripture-segmenter/` is included directly inside this repo under its own license.

## Contributing

New to GitHub? Welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) for a friendly 5-step guide to trying out ideas safely with Pull Requests.

## License

Released under the [MIT License](./LICENSE). Bundled third-party code in `contrib/semantic-scripture-segmenter/` keeps its own license.

## Contact

Questions or feedback? Reach out at `hungry4grace@gmail.com`.
