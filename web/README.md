# Finance Web

Angular 22 client for the Finance API. It replaces the vanilla JS app at the repository root page by page.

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
