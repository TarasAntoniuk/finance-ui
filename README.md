# Finance Accounting System — Web

Web client for the Finance API: bank accounts, payments and receipts, counterparties and other
reference data, balance and turnover reports, and user administration.

The application lives in [`web/`](web/README.md) and is built with Angular and Angular Material.

## Quick start

```bash
cd web
nvm use
npm install
npm start              # http://localhost:3000, talks to http://localhost:8080
```

See [`web/README.md`](web/README.md) for tests, builds and API type generation.

## Deployment

| Workflow | Runs on | Does |
| --- | --- | --- |
| `.github/workflows/web-ci.yml` | pull requests touching `web/` | builds and tests |
| `.github/workflows/web-deploy.yml` | pushes to `main` touching `web/`, or manual run | tests, builds and publishes to GitHub Pages |

The site is served at https://finance.tarasantoniuk.com. GitHub Pages must use **GitHub Actions**
as its source (Settings → Pages → Build and deployment), and the custom domain is set there too.
Unknown paths are answered with the app itself (`404.html` is a copy of `index.html`), so deep
links reach the Angular router.

## Backend

- Production API: https://api.tarasantoniuk.com
- Swagger UI: https://api.tarasantoniuk.com/swagger-ui.html
