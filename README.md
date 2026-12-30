[![Netlify Status](https://api.netlify.com/api/v1/badges/2dcc38e1-0357-4589-84c0-76ad5863d6b4/deploy-status)](https://app.netlify.com/sites/scrapspad/deploys)

# Scraps

A minimal two-pane browser notepad live at [scrapspad.com](https://scrapspad.com).

## Commands

Requires Node 22+ (`.nvmrc`).

```sh
npm install
npm run dev       # local dev server
npm test          # run unit/integration tests
npm run typecheck # TypeScript check
npm run build     # typecheck + production bundle -> build/
```

## Storage

- Notes persist in `localStorage` under `colOne` and `colTwo` (HTML strings) for full backward compatibility with existing data.
- Edits are mirrored to IndexedDB (`scraps-backup`) with rolling snapshots and automatic recovery if `localStorage` is wiped while IndexedDB remains intact.
- Open tabs stay in sync via the `storage` event so background tabs cannot overwrite newer edits.
