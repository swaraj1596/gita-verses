# Gita Verses

A tiny installable web app for reading the Bhagavad Gita one verse at a time — Sanskrit, transliteration, English, and Hindi — starting at Chapter 1, Verse 1. All 18 chapters / 700 verses are bundled locally, so it works fully offline once installed.

It's a PWA (Progressive Web App), not a native App Store app: no Xcode or Apple Developer account needed. On iPhone it installs from Safari straight to your home screen and opens full-screen like a normal app.

## Get it on your iPhone

1. Open the deployed URL in **Safari** on your iPhone (not Chrome — "Add to Home Screen" needs Safari).
2. Tap the **Share** icon (square with an arrow) in the toolbar.
3. Tap **Add to Home Screen**, then **Add**.
4. Open it from your home screen — it launches full-screen with its own icon, and works offline after the first load.

Swipe left/right (or tap the arrow buttons) to move between verses. Tap the menu icon to jump to any chapter/verse. Tap **EN**/**हिं** to switch translation language. Tap **Word Meanings** or **Commentary** below a verse to expand Swami Sivananda's word-by-word gloss and commentary, where available.

## Deploying

This app is a static site (no build step, no backend). It's deployed via the `.github/workflows/deploy.yml` GitHub Actions workflow to GitHub Pages on every push to `main`.

**One-time setup** (repo admin, ~30 seconds): in the repo, go to **Settings → Pages → Build and deployment → Source**, and select **GitHub Actions**. After that, every push re-deploys automatically and the workflow run shows the live URL (usually `https://<owner>.github.io/gita-verses/`).

To test locally instead:

```bash
python3 -m http.server 8080
# open http://localhost:8080 in a browser
```

## Data source

Verse text (Sanskrit, transliteration, English and Hindi translations) is from the [`divine-books`](https://www.npmjs.com/package/divine-books) npm package (MIT licensed), normalized into `data/chapter-*.json`.

Word meanings and commentary (Swami Sivananda) are from [`vedicscriptures/vedicscriptures.github.io`](https://github.com/vedicscriptures/vedicscriptures.github.io) (MIT licensed), parsed from its per-verse `siva.ec` field into structured `word_meanings` and `commentary` fields. Not every verse has a Sivananda commentary in the source data; those sections are hidden where absent.
