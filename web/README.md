# Finance Web

Angular 22 client for the Finance API.

## Requirements

Node 24.15 or newer (`nvm use` reads `.nvmrc`).

## Commands

```bash
npm install
npm start              # http://localhost:3000, talks to http://localhost:8080
npm test -- --watch=false
npm run build          # dist/finance-web
```

Port 3000 is in the backend CORS allowlist; other ports fail on credentialed requests.

The API base URL is chosen at runtime in `src/app/core/api/api-base-url.ts`: local backend on `localhost`, production API everywhere else.

## Demo data

`scripts/seed-purchases.mjs` fills the purchases module through the API: suppliers with a supply
contract each, items,
purchase invoices (one draft, some overdue) and supplier payments with a full allocation, a
partial one and a prepayment. Everything it creates has a `DEMO-` code, so a second run skips
what exists. It only reads unless `--apply` is given.

```bash
TOKEN=<localStorage.accessToken> node scripts/seed-purchases.mjs           # dry run: prints the plan
TOKEN=<localStorage.accessToken> node scripts/seed-purchases.mjs --apply   # writes
```

`API` defaults to production; set `API=http://localhost:8080` for a local backend.
