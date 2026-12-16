# Timed Petri Nets Simulator

![image](https://github.com/user-attachments/assets/d1874892-d7ca-4daf-92e8-8d30b20c1e68)

### Run program

```sh
bun install
bun run dev
```

Go to http://localhost:3000

The UI is available in English, Russian and Spanish (settings menu). The
**Examples** menu loads built-in textbook nets from `public/examples/`:
producer–consumer, dining philosophers, mutual exclusion, timed traffic light,
assembly line and vending machine.

### Checks

```sh
bun run check      # oxlint, oxfmt --check, typecheck, unit tests
bun run e2e        # Playwright tests against the dev server
bun run format     # rewrite files with oxfmt
bun run lint:fix   # apply safe oxlint fixes
```

E2E tests need a browser once: `bunx playwright install chromium`. CI runs lint,
format check, typecheck, unit tests, build, a smoke test and e2e tests.

### Release a new version

Open **Actions → Release → Run workflow**, select `main` and choose `patch`,
`minor` or `major`. The workflow runs checks and e2e tests, bumps `version` in
`package.json` with [bumpp](https://github.com/antfu-collective/bumpp), commits
`chore(release): vX.Y.Z`, pushes the `vX.Y.Z` tag, builds
and pushes `ghcr.io/artemiy111/timed-petri-nets:X.Y.Z` plus `:latest`, and creates
a GitHub Release.

### Run with Docker

```sh
docker compose up --build
```

Go to http://localhost:3000. To publish a different port, set `APP_PORT`:

```sh
APP_PORT=8080 docker compose up --build
```

The production image is built with `docker build -t timed-petri-nets .` and served on port 3000.

Every push to `main` publishes the image to GHCR:

```sh
docker pull ghcr.io/artemiy111/timed-petri-nets:latest
docker run --rm --memory=44m -p 3000:3000 ghcr.io/artemiy111/timed-petri-nets:latest
```

The image can be pulled anonymously. If pulls start requiring authentication, set
the package visibility to Public: profile → **Packages** → `timed-petri-nets` →
**Package settings** → **Danger Zone** → **Change visibility**.

### Observability

The app is built with TanStack Start (Vite). Runtime errors go to a GlitchTip
instance, Web Vitals go to logging and OpenTelemetry metrics, and the app emits
OpenTelemetry traces, metrics and logs from both the server and the browser.
The Sentry variables use the standard names, so pointing at Sentry instead of
GlitchTip is a matter of swapping the DSN.

Copy `.env.example` to `.env` and fill in the DSN from your GlitchTip project
(**Project settings → Client Keys (DSN)**):

```sh
cp .env.example .env
docker compose up -d
```

| Variable                              | Default                   | Purpose                                                                                                                                  |
| ------------------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `SENTRY_DSN`                          | empty                     | Sentry-compatible DSN. Empty disables reporting entirely.                                                                                |
| `SENTRY_ENVIRONMENT`                  | `production`              | Environment tag for events.                                                                                                              |
| `SENTRY_RELEASE`                      | empty                     | Release tag, e.g. the image tag or git sha.                                                                                              |
| `SENTRY_TRACES_SAMPLE_RATE`           | `0`                       | `0`..`1`. Above `0` sends pageload transactions, which also carry Web Vitals to GlitchTip.                                               |
| `OTEL_EXPORTER_OTLP_ENDPOINT`         | empty                     | OTLP/HTTP base URL, e.g. `http://otel-collector.monitoring.svc.cluster.local:4318`. Empty disables OTLP export; logs still go to stdout. |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT`  | derived                   | Optional override for the traces endpoint (`.../v1/traces`).                                                                             |
| `OTEL_EXPORTER_OTLP_METRICS_ENDPOINT` | derived                   | Optional override for the metrics endpoint (`.../v1/metrics`).                                                                           |
| `OTEL_EXPORTER_OTLP_LOGS_ENDPOINT`    | derived                   | Optional override for the logs endpoint (`.../v1/logs`).                                                                                 |
| `OTEL_SERVICE_NAME`                   | `petri-nets`              | `service.name` resource attribute.                                                                                                       |
| `OTEL_ENVIRONMENT`                    | `NODE_ENV`                | `deployment.environment.name` resource attribute.                                                                                        |
| `OTEL_SERVICE_VERSION`                | `SENTRY_RELEASE`          | `service.version` resource attribute.                                                                                                    |
| `OTEL_TRACES_SAMPLE_RATE`             | `1`                       | `0`..`1` trace sample rate.                                                                                                              |
| `OTEL_BROWSER_SAMPLE_RATE`            | `OTEL_TRACES_SAMPLE_RATE` | `0`..`1` browser trace sample rate. `0` keeps the browser SDK out of the bundle.                                                         |

Config is read at request time, so the same image works in every environment and
the published GHCR image needs no rebuild to enable reporting. Without a DSN the
Sentry SDK is never downloaded — it is a lazy chunk, not part of the initial bundle.

`src/server.ts` calls `initTelemetry()` before the first request. The server
SDK exports traces, metrics and logs over OTLP/HTTP; each signal is enabled by
its endpoint (signal-specific variable or the base endpoint plus `/v1/<signal>`).
There is no auto-instrumentation, so the SDK works under the Bun runtime that
serves the app. A request middleware in `src/start.ts` writes one `http.request`
log record per request with method, path, status, duration and handler type.
Batches leave through batch processors; a killed process can lose the last few
seconds of telemetry.

Logging always writes one JSON line to stdout in OpenTelemetry log shape
(`timestamp`, `severityNumber`, `severityText`, `body`, `attributes`). When a
logs endpoint is configured, the same record is also sent through OTLP logs.
Errors, Web Vitals and uncaught server errors use the same logger.

The browser SDK is loaded lazily and only when the browser sample rate is above
`0` (it falls back to `OTEL_TRACES_SAMPLE_RATE`). It traces page load and long
tasks and emits browser logs. Spans go to `/api/telemetry/v1/traces` and log
records to `/api/telemetry/v1/logs`; both routes relay them to the collector —
the collector is a ClusterIP service and is not reachable from the browser
directly.

Web Vitals are recorded as `web.vitals.*` histograms with `web.vital.name` and
`web.vital.rating` labels. The collector re-exports them in Prometheus format, so
they land in VictoriaMetrics in the homelab and in the bundled Prometheus locally.

`docker compose` also starts Grafana, Tempo and an OTLP collector
(`grafana/otel-lgtm`), and points the app at it. Traces show up in
http://localhost:3001 under **Explore → Tempo**, filtered by
`service.name = petri-nets`. In Compose an empty endpoint falls back to that
local collector; set `OTEL_EXPORTER_OTLP_ENDPOINT` to any OTLP/HTTP URL to
override it, or use `APP_PORT` and `OTEL_UI_PORT` when the default ports are
taken.

Web Vitals are always collected with the `web-vitals` package and posted to
`/api/vitals`, which logs one OTel-shaped JSON line per metric (body `web-vital`):

```sh
docker compose logs -f app | grep web-vital
```

Errors are reported from the root route error component
(`src/components/error-screen.tsx`), the server entry (`src/server.ts`) and
model import/export failures. Each reported error is also an `error.captured`
log record.

The image ships browser source maps and `SENTRY_RELEASE` set to the commit SHA,
so every event carries a release. The maps themselves are uploaded by the
deployment: a job in the homelab cluster runs `sentry-cli sourcemaps upload`
against that release, because the GlitchTip instance is not reachable from
GitHub runners. Without that upload GlitchTip still shows minified frames — the
maps in the image are only the input for it.

## License

Licensed under the [Apache License, Version 2.0](LICENSE). See [NOTICE](NOTICE) for attribution.
