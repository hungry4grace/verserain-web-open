# Contributing to VerseRain

Welcome! You don't need to be a GitHub expert to contribute. Everything you try happens in your own copy first, so you **cannot** break the main site.

## 5-Step Workflow (Fork → Branch → Pull Request)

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

## Ground Rules

- **Keep experiments safe & kind:** Be respectful in code, comments, and PR discussions.
- **Never commit secrets or personal data:** Do not commit `.env.local`, API keys, passwords, private keys, or spreadsheets/CSVs with real people's emails or names.
- **Small PRs are great:** One idea or fix per Pull Request makes it much easier to review and merge.
- **Don't worry about breaking things:** Pull Requests are reviewed before anything merges into `main`.

Have fun exploring and building!
