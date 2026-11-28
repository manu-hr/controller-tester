# Setup and deploy

## Prerequisites (Mac)
- Node.js 20 or newer: `brew install node` (or from nodejs.org). Check with `node -v`.
- Chrome.
- A GitHub account.

## Run locally
```bash
npm install          # first time only
npm run dev          # opens http://localhost:5173, reloads on save
npm run typecheck    # TypeScript errors only
npm test             # unit tests
npm run build        # production files into dist/
npm run preview      # serve dist/ locally to check the build
```

## Create the repo
```bash
git init
git add .
git commit -m "Starter structure and docs"
git branch -M main
git remote add origin https://github.com/<your-user>/controller-tester.git
git push -u origin main
```

## Deploy to GitHub Pages (Phase 4)
1. In the repo on GitHub: Settings > Pages > Build and deployment > Source: **GitHub Actions**.
2. Add `.github/workflows/deploy.yml`:

```yaml
name: Deploy
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm ci
      - run: npm run build
      - uses: actions/upload-pages-artifact@v3
        with: { path: dist }
  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment: { name: github-pages, url: "${{ steps.d.outputs.page_url }}" }
    steps:
      - id: d
        uses: actions/deploy-pages@v4
```
3. Push to `main`. The site appears at `https://<your-user>.github.io/controller-tester/`.
4. `vite.config.ts` uses `base: './'`, which works for that sub-path. If assets 404, set `base: '/controller-tester/'`.
