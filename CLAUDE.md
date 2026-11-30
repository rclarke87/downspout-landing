# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Downspout landing page

Static marketing page plus an interactive demo for Downspout (a free, self-hosted surplus allocator; the app lives in the separate `downspout` repo). Hosted at https://downspout.spinstate.dev.

## Rules
- **Never describe Downspout as a budgeting app or tool.** It decides where the *leftover* goes. A test enforces "not a budgeting app" is on the page.
- **Plain language.** No jargon or coined terms ("stock/flow", "praxis", etc.). Say "full", "limit", "buffer", "cash cover".
- **No borrowed vocabulary from other authors' writing.** The earlier version credited one author for terms; those are gone and a test fails if they return. Influences are credited by linking books in the "Simple on purpose" section only.
- **No third-party requests.** Fonts and the demo are self-hosted; the CSP in `nginx.conf` forbids anything else. No inline script.
- **No personal data.** All figures on the page are invented. Never add real numbers.
- **Pushing:** commit locally; push only when Rutger asks in that message. A push to `main` runs the pipeline; the production deploy job is manual.
- Do not use `pkill -f` with a pattern that appears in its own command; use `pgrep` and kill by PID.

## Commands
`bun run dev` (build + serve :8300), `bun test`, `bun run typecheck`, `bun run build`, `bun run sync-engine [path]`.

## Architecture
- `src/demo.ts` builds a plan with `planFromAnswers` (the same code the app's setup uses), runs `runSim` from `vendor/model.ts`, and renders buckets as a cascade: each tier shows what arrives, what each bucket takes, and what flows on. Sliders, style switch, card/bonus/repair toggles and a month scrubber all re-run the real engine.
- `vendor/` is copied from the app repo by `scripts/sync-engine.ts`; never edit it here. Change the engine in the app repo, then sync.
- `scripts/build.ts` bundles `src/demo.ts` to `dist/demo.js` and copies the page, CSS and `public/`.

## Release
Deployed from `main` via the manual `deploy_web01` job (image tagged by commit SHA, never `latest`). Release notes are not needed; the page is versioned by git. After the app's engine changes: `bun run sync-engine`, run tests, look at the page in a browser (use the Interceptor skill), then deploy.
