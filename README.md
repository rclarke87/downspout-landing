# Downspout landing page

Marketing site and live demo for [Downspout](https://github.com/rclarke87/downspout), served at <https://downspout.spinstate.dev>.

It is a static page. The demo is not a mock-up: it runs the real money engine (`vendor/model.ts`, `vendor/templates.ts`), copied from the app repo, so the numbers match the product.

```bash
bun install
bun run dev            # builds and serves http://localhost:8300
bun test               # engine scenarios behind the demo, plus copy and privacy checks
bun run typecheck
bun run sync-engine    # re-copy the engine from ../downspout (or: bun run sync-engine /path/to/downspout)
```

- `src/index.html`, `src/styles.css`: the page. `src/demo.ts`: the demo.
- `vendor/`: the engine. `vendor/ENGINE_VERSION` records which app version and commit it came from. After any engine change in the app repo, sync and redeploy.
- `Dockerfile` + `nginx.conf`: Bun build, then unprivileged nginx with a strict CSP (no inline script, no third-party requests).
- `.gitlab-ci.yml`: test, build and smoke-test the image, then a manual production deploy.

Licence: AGPL-3.0-or-later (see `LICENSE`).
