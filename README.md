[![Netlify Status](https://api.netlify.com/api/v1/badges/2dcc38e1-0357-4589-84c0-76ad5863d6b4/deploy-status)](https://app.netlify.com/sites/scrapspad/deploys)

# Scraps

A minimal two-pane browser notepad live at [scrapspad.com](https://scrapspad.com).

## Commands

Requires Node 22+ (`.nvmrc`).

```sh
npm install
npm run dev       # local dev server
npm run lint      # Biome lint + format check
npm run format    # Biome auto-fix + format
npm run typecheck # TypeScript check
npm test          # unit + integration tests (Vitest)
npm run test:e2e  # browser smoke tests (Playwright Chromium)
npm run build     # typecheck + production bundle + sw.js -> build/
```

## Durability

- Notes persist in `localStorage` under `colOne` and `colTwo` (HTML strings) for full backward compatibility with existing data.
- Edits are mirrored to IndexedDB (`scraps-backup`) with rolling snapshots and automatic recovery if `localStorage` is wiped while IndexedDB remains intact.
- Open tabs stay in sync via the `storage` and `visibilitychange` events so background tabs cannot overwrite newer edits.
- A generated Service Worker (`sw.js`) precaches the app shell for offline use and PWA installs (which also avoids Safari/iOS 7-day storage eviction).
