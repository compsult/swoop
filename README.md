# Swoop Scorekeeper

A fast, mobile-first, browser-only online scorekeeper for the **Swoop** card game.

## Features
- **Saved Player Roster (`localStorage`):** Add players once and tap to select who is playing each night. Includes seat-order adjustment, rename, color picker, and undoable removal.
- **Swoop Defaults Built In:** Lowest score wins, **300-point** default target score (switchable to `500` or `Custom` via Quickpick-ui), and standard card values (**5** for A–9, **10** for J/Q/K, **50** for 10/Joker).
- **Fast Round Entry (powered by Quickpick-ui):** 1-tap **"Who went out? (0 ★)"**, **Quickpick-ui** multi-column score picker (`0`–`350` in multiples of `5`, type-to-filter on desktop + touch grid on mobile + custom numeric fallback), and an optional **Swoop Cards** tap-to-sum calculator (`+5`, `+10`, `+50`).
- **Live Running Tally & Editable History:** Glanceable ranked standings with progress bars toward the target score, sort toggle (`Rank` / `Table`), tap-any-cell score correction, undo last round, late-joining player support, past games history, and dark mode.
- **Optional Server-Side Password Screen (Cloudflare Pages):** Includes `functions/_middleware.ts` so you can protect your hosted link with a shared friend-group password (no accounts, password kept secret in Cloudflare env vars while this repo stays public).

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

## Free Hosting Options ($0)

### Option A: Cloudflare Pages (Recommended — Free URL + Real Shared Password)
No custom domain required; Cloudflare gives you a free `https://<project>.pages.dev` HTTPS URL.

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com/) (free account) → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select your public `compsult/swoop` GitHub repository.
3. Configure build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. Click **Save and Deploy** (first build takes ~1 minute).
5. **Enable the shared password screen:**
   - Open your project in Cloudflare Pages → **Settings → Variables and Secrets**.
   - Click **Add** → choose **Secret** (encrypted) for **Production** (and optionally **Preview**).
   - **Variable name:** `SITE_PASSWORD`
   - **Value:** your chosen game-night password.
   - Click **Save**, then trigger a redeploy (**Deployments → ⋯ → Retry deployment**) so the new secret takes effect.
6. Share your `https://<project>.pages.dev` URL and password with friends. Friends only enter the password once per phone (saved via a signed 30-day `HttpOnly` cookie).

### Option B: GitHub Pages (Public, No Server-Side Password)
1. In your GitHub repo, open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Every push to `main` runs `.github/workflows/deploy.yml` and publishes at `https://compsult.github.io/swoop/`.

## Rollback / Undo / Delete
- **Change or disable the Cloudflare Pages password:**
  - *Change password:* Update `SITE_PASSWORD` in Cloudflare Pages → **Settings → Variables and Secrets** and retry the latest deployment (all previous cookies automatically invalidate because they are signed with the password).
  - *Disable password protection:* Delete the `SITE_PASSWORD` variable in Cloudflare Pages and redeploy — the middleware automatically passes all requests through openly.
  - *Remove middleware code completely:* Delete `functions/_middleware.ts` (and `src/lib/middleware.test.ts`) and push to `main`.
- **Undo or delete Cloudflare Pages hosting:**
  - Open your project in Cloudflare Pages → **Settings → Delete project**. This removes the hosted URL and secrets without touching your local files or GitHub repository.
- **Undo in-app changes:**
  - Removed a player from the roster? Tap **Undo** in the bottom toast within 5 seconds, or re-add them by name.
  - Entered a wrong round score? Tap any score cell in **Round History** to edit it, or open **Game Options (`⋯`) → Undo Round** to remove the most recent round.
  - Clear local browser data completely (irreversible): open DevTools → Application → Local Storage → delete `swoop_scorekeeper_v1`.
- **Undo GitHub Pages hosting:**
  - Go to **Settings → Pages** and set Source to **None** (or click **Unpublish site**), or revert commits via `git revert <commit-sha>`.
