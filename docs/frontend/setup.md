# Frontend foundation (F02)

The web interface contains four accessible placeholders: `/`, `/demo`,
`/evaluation`, and `/about`. It does not upload résumés, invoke providers, connect
to PostgreSQL, or fetch fonts. Gradio and the synchronous backend are unchanged.

## Pinned toolchain

Checked against official sources on 2026-12-10:

| Component | Exact version | Reason |
| --- | --- | --- |
| Node.js | 24.24.0 | Supported LTS security release; satisfies the testing stack |
| npm | 11.21.3 | Bundled with the selected Node release |
| Next.js / eslint-config-next | 16.5.1 | Stable Next 16 patch, active LTS |
| React / React DOM | 19.3.1 | Matching stable versions compatible with Next |
| TypeScript | 6.0.3 | Within eslint-config-next's supported TypeScript range |
| ESLint | 9.39.5 | Compatible flat-config/plugin major |
| Vitest / jsdom | 5.1.2 / 31.1.0 | Compatible with Node 24.24.0 |
| Playwright | 1.65.2 | Matching test runner and Chromium installation |

All direct dependencies use exact versions. The generated npm lockfile records
transitive versions and package integrity; do not regenerate it casually.

Official references:

- [Next 16.5.1 release](https://github.com/vercel/next.js/releases/tag/v16.5.1)
- [Next support policy](https://nextjs.org/support-policy)
- [Next installation requirements](https://nextjs.org/docs/app/getting-started/installation)
- [Next Vitest setup and async component limitation](https://nextjs.org/docs/app/guides/testing/vitest)
- [Next security advisories](https://github.com/vercel/next.js/security/advisories)
- [Next advisory GHSA-pc58-hwjq-p385](https://github.com/vercel/next.js/security/advisories/GHSA-pc58-hwjq-p385)
- [Next advisory GHSA-rhh4-g77r-r9qj](https://github.com/vercel/next.js/security/advisories/GHSA-rhh4-g77r-r9qj)
- [Node 24.24.0 security release](https://nodejs.org/en/blog/release/v24.24.0)
- [Node release support schedule](https://github.com/nodejs/release)
- [React releases and security notices](https://react.dev/blog)
- [Playwright installation](https://playwright.dev/docs/intro)

The listed Next advisories are patched at 16.4.5; the selected version is newer.
This is a dated review, not a promise that later advisories cannot affect these pins.

ESLint 9 is marked unsupported/deprecated by npm. Next's current
`eslint-plugin-react` and `eslint-plugin-import` peer ranges still exclude ESLint
10. The pin avoids unsupported peer overrides; upgrading this tooling awaits
compatible plugin releases. The initial clean install's audit reported zero
vulnerabilities, which does not remove this support limitation.

## Install and run

Run commands from the repository root. Install the official Node version named in
`frontend/.node-version` using your normal Node version manager, then check
`node --version` and `npm --version` against the table. `preinstall` rejects a
different Node version. No global npm or Python dependency upgrade is needed.

```bash
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open `http://localhost:3000`. Production verification:

```bash
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run test:unit -- tests/unit/foundation.test.tsx
npm --prefix frontend run browsers:install
npm --prefix frontend run test:e2e -- tests/e2e/foundation.spec.ts
npm --prefix frontend run test:a11y
npm --prefix frontend run build
npm --prefix frontend run start
```

Chromium and its OS libraries must be available. A missing browser, unavailable
loopback networking, or missing OS library is a blocked browser check, never a
passing result. Playwright's documented system-dependency installation may need
administrator access; it is separate from `npm ci`.

The mandatory browser projects are Chromium desktop, mobile emulation, and
reduced motion. `CM_EXTRA_BROWSERS=1` additionally selects Firefox and WebKit;
install those engines before selecting them. Mobile emulation does not certify
a physical device. Zero matching tests fail. Browser retries are disabled and
`test.only` fails. Async server component behavior is exercised by Playwright.

Browser tests own two loopback servers: a production build on port 3100 and an
isolated development fixture server on 3101. They refuse to reuse existing
servers. Keep both ports free. The fixture build uses `.next-fixtures`, so it
cannot overwrite the production build. Test reports and build caches are ignored.

## Contract generation

```bash
npm --prefix frontend run types:generate
npm --prefix frontend run types:check
```

`src/lib/api/generated/web-contract.ts` is derived from the existing
`docs/frontend/web-contract.generated.json`. Generation is deterministic; the
embedded SHA-256 and exact-content check detect drift. Lint includes this check.
The generated types describe **planned** DTOs. They do not prove route availability,
validate JSON at runtime, or enforce all Python cross-field invariants. Runtime
parsing and API integration belong to later steps. No unchecked `any` is allowed
in TypeScript source, including generated transport types.

## Test isolation and privacy

Unit tests block browser fetch, XMLHttpRequest and WebSocket APIs. Browser tests
block service workers and allow only the two test origins, declared page paths,
Next assets, and the fixture server's development diagnostics/HMR and bundled
local overlay font (no remote font request). Unexpected
network requests are aborted and fail the test. There is no provider fixture
presented as a live provider run.

The isolated error test uses `CAREERMATCH_TEST_RUNTIME=playwright` plus
`PLAYWRIGHT_TEST=1` in a development-only child process. Build/start reject fixture
mode; a public fixture environment setting also fails configuration. A query
parameter or request header cannot activate fixtures in production. The private
fixture process alone recognizes `__cm_error=1` to throw a fixed synthetic error
and exercise the real route boundary. Error components never display the exception.

Do not put credentials in `frontend/.env*`. These placeholders need no credentials;
the command wrapper removes common backend credential variables from child
processes and disables Next telemetry. Frontend builds contain no remote font,
DB, or Gemini integration. The tests use synthetic error strings only.

## Harness self-check

Temporarily change a foundation unit assertion to an intentionally wrong value,
run its selected test command, confirm a nonzero exit, then restore the assertion
and rerun. The same principle applies to a temporary deliberate browser assertion.
Do not commit intentional failures or use `--passWithNoTests`. An absent selected
test must also return nonzero. See `steps/F02.md` for the actual checks and any
environment blockers observed during this implementation.
