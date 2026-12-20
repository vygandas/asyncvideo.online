# Contributing to Asyncvideo

The goal is to make screen recording and sharing easy for teams that run their own infrastructure. Contributions are licensed under [AGPL-3.0-only](LICENSE). Keep changes focused, include tests and update the documentation for any visible behavior change.

## Local development

Use Node.js 22.20 or newer, pnpm 10.33.0, Docker Compose, and FFmpeg with libx264, AAC, libvpx and Opus support. The following steps assume a fresh checkout. Skip setup if `.env` already exists.

```sh
pnpm install --frozen-lockfile
pnpm setup:local
pnpm db:up
pnpm dev
```

The development command exports the web app, starts the API and runs a separate worker. Rebuild the web export after changing it. Run `pnpm desktop` in another terminal for the Electron recorder. If you have the full Compose stack running, stop its application containers first with `docker compose stop api worker`. Avoid running two workers against the same database with different storage backends.

| Location | Responsibility |
| --- | --- |
| `apps/api` | NestJS HTTP and WebSocket entry points, authorization, OpenAPI and optional MCP |
| `apps/worker` | NestJS application context, PostgreSQL leases and FFmpeg |
| `apps/web` | Next.js page entries and browser watch page |
| `apps/desktop` | Electron main process, sandboxed bridge and native packages |
| `packages/contracts` | Shared types, request classes, Zod constraints and examples |
| `packages/api-client` | Browser and desktop transport, upload requests and formatting |
| `packages/ui` | Dashboard and recorder containers, hooks, RTK Query and Storybook |
| `packages/core` | PostgreSQL, migrations, password handling and storage adapters |

Read [AGENTS.md](AGENTS.md) for workspace conventions. Keep business logic in hooks, services and containers. Add colocated stories for presentational components. Use shared request schemas for both dashboard and API validation. Add new schema changes as forward migrations under the advisory lock. Keep queries subscribed while awaiting results. Realtime messages invalidate cache tags, never substitute for authorization.

## Verification

```sh
pnpm build
pnpm test
pnpm test:integration
pnpm exec playwright install chromium --only-shell
pnpm test:browser
pnpm test:s3
pnpm knip
pnpm storybook:build
```

Use a dedicated local test database. Integration tests create an isolated schema and two workers and clean up their test data. Run these suites sequentially since they share a local port. The browser test uses simulated capture devices, verifies reconnect and checks live updates between two tabs. The S3 test starts a temporary local SeaweedFS container. Use `pnpm storybook` to work on individual components.

On Linux, build the AppImage with `pnpm dist:desktop` then run `pnpm test:desktop` for the packaged app smoke test. To exercise a running local Compose deployment, `pnpm test:compose` signs in using the local bootstrap credentials, checks an HLS playlist and deletes its temporary recording. Check real devices using the [native checklist](docs/desktop.md).

## Releases

A `vX.Y.Z` tag starts the [release workflow](.github/workflows/release.yml). It builds AppImage, NSIS and DMG packages on native runners, publishes the corresponding server image to GHCR, and attaches installers and checksums to a GitHub release. The registry name follows the repository name. Check public package visibility before announcing a release. Desktop signing and macOS notarization require release credentials and are not configured here. Keep the exact corresponding source available with each release.

Report suspected security problems privately to the repository maintainers. Avoid posting private recordings, access keys or share URLs in issues.
