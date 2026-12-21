## Asyncvideo {{tag}}

Record a screen or window with narration and a movable camera circle. Choose **Stop & share** and paste the link. Viewers can watch in a browser without an account. Your team controls the server and files.

### What's changed

- [PR #{{prNumber}}]({{root}}/pull/{{prNumber}}) · <code>{{title}}</code>

[Compare {{previousTag}} with {{tag}}]({{root}}/compare/{{previousTag}}...{{tag}})

### Desktop installers

On a Mac, choose **Apple menu → About This Mac**. A **Chip** entry indicates Apple silicon. An Intel processor uses the x64 installer.

| Platform | Installer | Installation |
| --- | --- | --- |
| macOS · Apple silicon | [ARM64 DMG]({{downloads}}/Asyncvideo-{{version}}-arm64.dmg) | Drag Asyncvideo into Applications. |
| macOS · Intel | [x64 DMG]({{downloads}}/Asyncvideo-{{version}}-x64.dmg) | Drag Asyncvideo into Applications. |
| Windows x64 | [EXE installer]({{downloads}}/Asyncvideo-{{version}}.exe) | Check that the publisher is **Solidmatics Inc.** and run the installer. |
| Linux x64 | [AppImage]({{downloads}}/Asyncvideo-{{version}}.AppImage) | Run `chmod +x Asyncvideo-{{version}}.AppImage`, then `./Asyncvideo-{{version}}.AppImage`. |

Use the notarized DMG for a first Mac installation. The updater uses the [Apple silicon ZIP]({{downloads}}/Asyncvideo-{{version}}-arm64.zip) or [Intel ZIP]({{downloads}}/Asyncvideo-{{version}}-x64.zip).

### Verify your download

Save [SHA256SUMS]({{downloads}}/SHA256SUMS) and [SHA256SUMS.sig]({{downloads}}/SHA256SUMS.sig) beside the installer or server archive. Confirm the [Ed25519 public key]({{docs}}/releases/update-public.b64) with Solidmatics Inc. through an independently trusted channel.

```text
{{publicKey}}
```

Use the [verification commands]({{docs}}/releases.md#verify-a-manual-download) to check the signature, then the file’s SHA-256 hash. Proceed only if both checks pass for your exact filename.

Keep OS protections enabled. Windows can warn about a new installer even with a valid signature. If installation is blocked, choose **New recording** in the web dashboard.

### Make your first recording

1. Create a device key under **API keys** in the dashboard. Enter it with your server URL in the app.
2. Enable **Keep separate sources** for private editing files. Viewers see the combined video. Reopening the recorder during full-screen capture pauses all inputs. Choose **Resume** to continue.
3. The recorder checks playback before copying the link. In **My videos**, set a password, make the recording private or replace the link.

### Host the server

The API and FFmpeg worker use the same Linux AMD64 image, [`{{image}}`]({{root}}/pkgs/container/{{package}}). For a **new local installation**, extract the [matching source ZIP]({{root}}/archive/refs/tags/{{tag}}.zip). From the folder containing `compose.yaml`, with Docker Compose and Node.js 22.20 or newer, run

```sh
node scripts/setup-local.mjs
printf '%s\n' 'ASYNCVIDEO_IMAGE={{image}}' >> .env
docker compose pull
docker compose up -d --no-build --wait
```

**Offline installation** · Transfer the verified [server archive]({{downloads}}/Asyncvideo-{{version}}-server-linux-amd64.tar.gz), source ZIP and `postgres:17-alpine` image to the host. Run `docker load -i Asyncvideo-{{version}}-server-linux-amd64.tar.gz` and load PostgreSQL separately. Keep the same `ASYNCVIDEO_IMAGE` setting and skip `docker compose pull`.

Sign in at [localhost:3080](http://localhost:3080) with `admin@example.test` and the generated `ADMIN_PASSWORD` in `.env`. [Configure HTTPS and a public domain]({{docs}}/hosting.md#first-start) before sharing externally.

### Upgrades and limits

- **Desktop** · Finish uploads, then use **Preferences → Check for updates** in an installed stable release. Choose **Download**, then **Restart and install**. Replace development builds and extracted AppImages manually. Keep your app profile.
- **Server** · [Back up PostgreSQL and media]({{docs}}/backup.md). Keep your existing `.env`, Compose project name and volumes. Update `ASYNCVIDEO_IMAGE` to the tag above and run the two Compose commands to upgrade the API and worker together.
- **Known limits** · Playback uses one HLS stream up to 1080p at 30 fps. [Recovered drafts]({{docs}}/desktop.md#recover-an-interrupted-recording) can lose the last few seconds after a crash.

[Report a problem]({{root}}/issues/new) with your OS, processor, app version and steps to reproduce it. Leave out recordings, private links and credentials.
