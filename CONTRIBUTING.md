# Working together on Daftar

Use one branch per task from the latest `main`. For example, use
`instinct/preview-layout` or `codex/search-results`. Coordinate work in
the repository by naming the task and affected files before editing.
Fetch the latest changes before opening a pull request. If two changes
touch the same code, ask the other contributor to review the conflict.

## Local checks

Use Node.js 24 with the checked-in lockfile.

```sh
npm ci
npm run check
npm test
npm run build
```

The backend tests use a temporary PostgreSQL database in memory, simulated
storage and payment responses. For an optional one-page local PDF round trip
set DAFTAR_SAMPLE to an absolute path outside this repository.
Do not commit that file. A static Vite server alone does not run Netlify
Functions, Identity or PostgreSQL.

## Scope and review

- The Arabic RTL client is in src. The handlers are in netlify/functions.
  Keep authorization, pricing and file checks on the server.
- New SQL migrations go under netlify/database/migrations. Keep previously
  deployed migrations unchanged.
- Use synthetic accounts and documents for testing. Do not copy customer
  data, keys, cookies, .env, .netlify, PDFs or production dumps into Git.
- Preserve the single-owner policy and publisher approvals. Keep paid
  checkout disabled until the owner activates a merchant account.
- Describe changes and tests in a pull request to main. For layout changes
  include a mobile check. Leave deployment and merging to the owner.
- With read-only repository access, supply a patch created with
  `git diff --binary HEAD` after staging new files locally and checking
  the diff. Include the base commit ID and the test results.
