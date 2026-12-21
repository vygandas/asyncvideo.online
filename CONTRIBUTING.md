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

## Before pushing

~~~sh
pnpm hooks:install
pnpm check
~~~

The first command configures this clone to run the versioned pre-push hook. If you already have custom hooks, review *.githooks/pre-push* before changing your hooks path. The hook checks for uncommitted changes and sensitive filenames, then runs the same fast checks as CI. It needs no running services.

| Command | Coverage |
| --- | --- |
| pnpm format | Apply Prettier across the workspace, including build configuration |
| pnpm check | Formatting, Oxlint with warnings treated as failures, project conventions, TypeScript, Knip and unit tests |
| pnpm verify | All fast checks plus Storybook, production web build, browser journeys, PostgreSQL, FFmpeg, S3 and restore tests |
| pnpm test:restore | [Rehearse a database and media restore](docs/backup.md#automated-rehearsal) with disposable storage |
| pnpm verify:linux | All of the above plus AppImage packaging, Electron, global shortcuts and native X11 capture |
| pnpm test:compose | Upload, process, play and delete a sample video against a running local Compose deployment |

The conventions script uses the TypeScript compiler to check source structure, identifier naming, inline types, Storybook placement, semantic CSS tags and subscribed RTK Query reads. It also checks SQL files for foreign keys. Review responsibility boundaries, accessibility and duplication by hand. Make a change to an existing test only when the intended behavior changes.

For the full Linux run, start the dedicated local test database with **pnpm db:up**, install FFmpeg, Docker, xvfb, xauth, xdotool and desktop-file-utils, then run

~~~sh
pnpm exec playwright install chromium --only-shell
pnpm verify:linux
~~~

The camera checks use a synthetic webcam and screen. FFmpeg decodes the uploaded HLS segment to verify the camera circle moves, resizes and leaves the corners clear. The tests also check camera permission denial, track release and the microphone track.

Both recorder tests also capture distinct screen and camera colors plus 440 Hz microphone and 880 Hz desktop tones. They decode the downloaded files and public mix, check access control, and exercise pause and resume. The browser test takes the upload offline and reloads the profile.

For an additional Linux loopback check, build the desktop package and run `sh scripts/test-linux-audio.sh`. This requires Xvfb, xdotool, dbus-run-session, PipeWire with pipewire-pulse, WirePlumber 0.5 or later, pactl and paplay. The test uses a temporary audio session with a virtual speaker and silent input. It checks the speaker tone in the private desktop file and the combined HLS segment with the mic off.

The integration suites create temporary PostgreSQL schemas and two independent workers. Run suites sequentially because they share a local API port. The S3 suite starts a temporary SeaweedFS container. The browser test checks reconnect, playback and cross-tab updates. The AppImage check validates the bundled desktop entry and license, then runs the extracted application. The native Linux test records an isolated Xvfb screen, reopens the recorder while capturing, resumes and uses system shortcuts. It checks every decoded frame of the saved screen and the shared HLS recording for visible controls and checks the camera overlay separately. It leaves the host display alone. Check real microphones, platform permissions and Wayland with the [native checklist](docs/desktop.md).

For the long recording regression, run `LONG_CAPTURE=1 pnpm test:native` after packaging on Linux. It reopens the recorder at 19 seconds, declines the partial share, resumes and verifies about 65 seconds of published footage with a camera overlay. Set `TEST_API_PORT` to an unused port if another suite is using the default.

Inspect the screenshots in *test-results/* and click through the affected screens before merging. Run **pnpm storybook** for component development.

## Releases

Set the desktop version, write the matching [release notes](docs/releases/v0.1.0-preview.1.md) and follow the [release checklist](docs/releases.md#prepare-a-version). Branch builds are unsigned development packages. [Draft preview](.github/workflows/preview.yml) collects the checked installers and server archive for review. Pushing a stable `vX.Y.Z` tag triggers [signed publication](.github/workflows/release.yml). Confirm the downloads, matching source and container image are available without signing in before announcing a release.

Report suspected security problems privately to the repository maintainers. Avoid posting private recordings, access keys or share URLs in issues.
