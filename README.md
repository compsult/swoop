# Swoop Scorekeeper

A fast, mobile-first, browser-only online scorekeeper for the **Swoop** card game.

## Features
- **Saved Player Roster (`localStorage`):** Add players once and tap to select who is playing each night. Includes seat-order adjustment, rename, color picker, and undoable removal.
- **Swoop Defaults Built In:** Lowest score wins, **300-point** default target score (switchable to 500, Unlimited, or Custom), and standard card values (**5** for A–9, **10** for J/Q/K, **50** for 10/Joker).
- **Fast Round Entry (powered by Quickpick-ui):** 1-tap **"Who went out? (0 ★)"**, **Quickpick-ui** multi-column score picker (`0`–`350` in multiples of `5`, type-to-filter on desktop + touch grid on mobile + custom numeric fallback), and an optional **Swoop Cards** tap-to-sum calculator (`+5`, `+10`, `+50`).
- **Live Running Tally & Editable History:** Glanceable ranked standings with progress bars toward 300, sort toggle (`Rank` / `Table`), tap-any-cell score correction, undo last round, late-joining player support, past games history, and dark mode.

## Run Locally
```bash
npm install
npm run dev
```

Build for production:
```bash
npm run build
```

Run tests:
```bash
npm test
```

## Free Hosting Options (Static Site — $0)
Because the app compiles to static files in `dist/` with relative asset paths (`base: './'`), it deploys for free on any static host:

### Option A: GitHub Pages (Included Workflow)
1. Push this repo to GitHub on the `main` branch.
2. In your GitHub repo, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Every push to `main` runs `.github/workflows/deploy.yml` and publishes your live URL.

### Option B: Cloudflare Pages / Netlify / Vercel
1. Connect your Git repository.
2. Set **Build command:** `npm run build`
3. Set **Publish / Output directory:** `dist`
4. Deploy.

## Rollback / Undo / Delete
- **Undo in-app changes:**
  - Removed a player from the roster? Tap **Undo** in the bottom toast within 5 seconds, or re-add them by name.
  - Entered a wrong round score? Tap any score cell in **Round History** to edit it, or open **Game Options (`⋯`) → Undo Round** to remove the most recent round.
  - Clear local browser data completely: open your browser DevTools → Application → Local Storage → delete the key `swoop_scorekeeper_v1` (this is irreversible once cleared).
- **Undo or remove GitHub Pages hosting:**
  - To temporarily unpublish: go to **Settings → Pages** and set Source to **None** (or click **Unpublish site**).
  - To revert to an earlier version: `git revert <commit-sha>` and push to `main` to redeploy the prior build.
  - To stop automatic deployments: delete `.github/workflows/deploy.yml` and push.
- **Remove Cloudflare Pages / Netlify / Vercel site:**
  - Delete the project from the host's dashboard (**Project Settings → Delete Project**). This does not delete your local code or GitHub repository.
