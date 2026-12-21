# Hosting Asyncvideo

## Prebuilt server image

Use the image tag and matching source ZIP from the [latest release](https://github.com/vygandas/asyncvideo.online/releases/latest). The examples below use [Asyncvideo v0.1.0](https://github.com/vygandas/asyncvideo.online/releases/tag/v0.1.0). Use one [Linux AMD64 container image](https://github.com/vygandas/asyncvideo.online/pkgs/container/asyncvideo.online) for both the API and worker. Download and extract the [matching source ZIP](https://github.com/vygandas/asyncvideo.online/archive/refs/tags/v0.1.0.zip) for `compose.yaml` and the setup script. Install Docker with Compose and Node.js 22.20 or newer.

For a **new installation**, open the extracted folder and run

~~~sh
node scripts/setup-local.mjs
printf '%s\n' 'ASYNCVIDEO_IMAGE=ghcr.io/vygandas/asyncvideo.online:v0.1.0' >> .env
~~~

For a public deployment, configure the [first-start settings](#first-start) in `.env` before starting the services. Then run

~~~sh
docker compose pull
docker compose up -d --no-build --wait
~~~

Open [localhost:3080](http://localhost:3080) and sign in with the administrator credentials in `.env`. The local setup defaults to `admin@example.test` and generates `ADMIN_PASSWORD`.

**Install from the archive.** If the registry is unavailable, download the [Linux AMD64 server archive](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/Asyncvideo-0.1.0-server-linux-amd64.tar.gz), [SHA256SUMS](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/SHA256SUMS) and [signature](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/SHA256SUMS.sig). [Verify the archive](releases.md#verify-a-manual-download) before loading it. After setting up `.env` above, replace the pull and startup commands with

~~~sh
docker load -i Asyncvideo-0.1.0-server-linux-amd64.tar.gz
docker compose pull postgres
docker compose up -d --no-build --wait
~~~

For an offline host, transfer and load the `postgres:17-alpine` image too and skip the pull.

**Upgrading.** [Back up the database and media](backup.md) first. Keep the existing Compose project name, environment file and volumes. Use the matching Compose file and set `ASYNCVIDEO_IMAGE` in the existing `.env` to the exact image from the release you are upgrading to. Pull and start both services as above. Skip the first-time setup script.

## First start

For a private evaluation, follow the [Compose quick start](../README.md). Compose binds the API and PostgreSQL ports to loopback. The server image runs as the Node user, starts the API by default, and contains FFmpeg for the worker.

For an internet-facing deployment, choose an administrative email and a long random password before first boot. The initial account is created only when the database has no administrator. Changing the environment afterwards does not rotate existing credentials. Preserve access to this account. The prototype has no email password-reset service.

| Setting | Meaning |
| --- | --- |
| `PUBLIC_URL` | Exact public origin including scheme and any non-default port. Use HTTPS on a dedicated hostname with no path prefix. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial administrator, minimum 12 password characters. Remove bootstrap credentials from the environment after first use and store them in your password manager. |
| `DATABASE_URL` | Direct PostgreSQL URL used by both processes. LISTEN needs a session connection. Compose derives its internal URL from the generated URL-safe `POSTGRES_PASSWORD`. |
| `HOST`, `PORT` | API defaults to all IPv4 interfaces on 3080. In Compose keep the internal port at 3080. |
| `PROXY_HOPS` | Set only when the API can be reached exclusively through a known number of trusted forwarding proxies. |
| `MAX_UPLOAD_MB`, `USER_QUOTA_MB` | Maximum per file and per user in MiB. Defaults are 2048 and 20480. Quota reserves the combined upload plus every optional source, including unfinished uploads. Actual disk use varies with encoding. |
| `SENTRY_DSN` | Optional error intake controlled by the operator. The API and worker send a fixed operation description, error category and reporting stack. No DSN is configured by default. Keep the DSN server-side. |
| `SOURCE_URL` | Accessible URL of the corresponding source. Shown on the sign-in, library and watch pages. |

A minimal Caddy site on the Compose host can proxy both HTTP and WebSockets.

```Caddyfile
video.example.org {
  reverse_proxy 127.0.0.1:3080
}
```

Point DNS at the server, set `PUBLIC_URL=https://video.example.org`, and restart the API. Forward `/events` upgrades. Proxies must accept at least 4 MiB per PUT. Do not cache authenticated responses or log credentials and share URLs. Keep the database and storage off the public network. The browser session cookie is HTTP-only, with Secure enabled for HTTPS origins.

## Storage

Without `S3_BUCKET`, both processes must mount the **same** directory at `DATA_DIR`. The Compose volume is mounted at `/data`. Source checkouts default to `.data` under the repository root. Do not expose this directory via a web server.

For a private S3-compatible bucket, configure the same settings on API and workers.

| Setting | Value |
| --- | --- |
| `S3_BUCKET` | Bucket name |
| `AWS_REGION` | AWS region or the region supplied by the storage provider |
| `S3_ENDPOINT` | Empty for AWS. For R2 use the account S3 endpoint and region `auto`. For Railway use the bucket endpoint. |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Credentials for this bucket. On AWS the SDK can also use its default credential chain. |
| `S3_PATH_STYLE` | Set to `true` for stores requiring path-style requests. |

Grant list, get, put and delete permissions for the bucket's `asyncvideo/` prefix. Do not enable public access. Changing the backend does not migrate files. Stop writes, back up both stores and transfer the directory contents to the matching prefix before switching.

## Operations

Follow the [backup and recovery runbook](backup.md) for consistent PostgreSQL and media snapshots, isolated restores and a repeatable playback rehearsal.

```sh
docker compose ps
docker compose logs --tail 100 api worker
docker compose up -d --no-build --scale worker=3
curl -fsS http://localhost:3080/health
```

Each worker processes one video at a time. Budget CPU, RAM and temporary disk for each concurrent input plus its encoded output. Use container resource limits suited to your host. PostgreSQL also stores passwords as salted hashes, device key digests, analytics and captions. Back up PostgreSQL and media together, test restoring a separate instance and protect the backups as private data. A health check covers the API and database. Verify uploads separately after changing bucket credentials or worker limits.

Upgrade the API and workers together before using **Keep separate sources**. Startup applies the schema migration. Existing videos have no separate files. Private originals live under the recording's `originals/` prefix in the same private volume or bucket as playback media. Include those objects in backups and avoid lifecycle rules that would remove them while a video is still in use. The worker removes only the combined input after successful processing. A full camera frame can show more than the watch page. Restrict storage access accordingly.

A failed encode keeps its input for retry or deletion. Deleting a recording removes access immediately and schedules storage cleanup. Interrupted workers release their jobs after lease expiration. Disabling a user removes credentials and hides their shares. Re-enabling restores their existing links. Revoke a link permanently by changing access. Previously downloaded or buffered bytes cannot be recalled.
