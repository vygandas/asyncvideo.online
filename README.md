# Asyncvideo

[![Builds](https://github.com/vygandas/asyncvideo.online/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/vygandas/asyncvideo.online/actions/workflows/check.yml)
[![License](https://img.shields.io/badge/license-AGPL--3.0--only-blue)](LICENSE)

Record a screen or window, stop, and paste the link. Your organization owns the domain, database, video files and device credentials. Viewers can open an unlisted link in a browser without an account.

## Downloads

**[Latest installers and release notes](https://github.com/vygandas/asyncvideo.online/releases/latest)** · No GitHub account required. On your Mac, check **Apple menu → About This Mac** to choose Apple silicon or Intel.

| Platform | [v0.1.0 downloads](https://github.com/vygandas/asyncvideo.online/releases/tag/v0.1.0) |
| --- | --- |
| macOS · Apple silicon | [DMG for M-series Macs](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/Asyncvideo-0.1.0-arm64.dmg) |
| macOS · Intel | [DMG for Intel Macs](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/Asyncvideo-0.1.0-x64.dmg) |
| Windows x64 | [EXE installer](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/Asyncvideo-0.1.0.exe) |
| Linux x64 | [AppImage](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/Asyncvideo-0.1.0.AppImage) |
| Server · Linux AMD64 | [Docker image archive](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/Asyncvideo-0.1.0-server-linux-amd64.tar.gz) · [Compose setup](docs/hosting.md#prebuilt-server-image) |

[Desktop installation](docs/desktop.md#install-the-recorder) · [Matching source ZIP](https://github.com/vygandas/asyncvideo.online/archive/refs/tags/v0.1.0.zip) · [SHA256SUMS](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/SHA256SUMS) · [Signature](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/SHA256SUMS.sig) · [Public key](docs/releases/update-public.b64) · [Verification guide](docs/releases.md#verify-a-manual-download)

Asyncvideo runs without a vendor login, cloud transcription service or GPU.

<p>
  <img src="docs/images/recorder.png" width="337" alt="Linux desktop recorder with camera, microphone, quality and caption controls">
  <img src="docs/images/preferences.png" width="337" alt="Preferences for the global shortcut and tray behavior">
</p>

## Run locally with Docker Compose

On Linux AMD64, [use the prebuilt server image](docs/hosting.md#prebuilt-server-image) to skip the build. To build from source, install Docker with Compose and Node.js 22.20 or newer. From a new checkout run

```sh
node scripts/setup-local.mjs
docker compose build api
docker compose up -d --no-build --wait
```

Open [localhost:3080](http://localhost:3080). Sign in with `admin@example.test` and the generated `ADMIN_PASSWORD` in the local `.env`. The setup script generates random passwords and refuses to overwrite an existing file. Run it once per installation. The API initializes PostgreSQL on first start.

1. Choose **New recording** or upload an MP4, MOV or WebM. Screen capture requires a secure browser context such as localhost or HTTPS.
2. Select a microphone or mute it, check the meter, and choose a quality setting. To include your face, select **Default camera** or a specific webcam. Drag the live circle and adjust **Circle size**. Choose a window or screen. The desktop app hides for full-screen capture. Reopening it pauses all inputs. Choose **Resume** to continue. In a browser, choose another tab or window to [keep the recorder out of the picture](docs/desktop.md#keep-the-recorder-out-of-the-picture).
3. **Stop & share** saves a local copy for upload. Before copying a link, the app checks the duration, source uploads, playlist, first and last segments, and current access settings. If verification fails, the local copy stays available in **My videos**. If you see a recording warning, save the available files from **My videos**. If the browser denies clipboard access, use **Copy link** on the video card.
4. Open **Manage video** to rename, require a password, make the recording private, replace its link, or delete it. Changing access invalidates the previous link and all its media URLs.

A localhost link only works on that machine. Before sharing externally, configure your HTTPS origin and reverse proxy using the [hosting guide](docs/hosting.md).

## Save the inputs for editing

Both recorders make a single shareable video by default. To edit the screen, camera or sound later, enable **Keep separate sources** before recording. The recorder also uploads one private file per active input to your server. Find them under **My videos → Manage video → Original files**. The watch link only plays the combined result.

Enable **Desktop audio** separately for each recording that needs it. In a browser, choose a source with sound and allow audio in the share picker. [Read about device support and privacy](docs/desktop.md#keeping-separate-sources) before recording sensitive material. The full camera frame can include details outside the circle.

## Connect a desktop recorder

In **Users**, create accounts for other members. In **API keys**, choose the account and give each device a name. Save the key when shown. Enter the server URL and key in the desktop app. A recorder can manage its owner's videos. Account administration requires a signed-in browser.

Use **Preferences → Check for updates** in the signed desktop app. [Automatic checks](docs/desktop.md#updates) are optional. If your operating system blocks installation, keep its protections enabled and use the browser recorder.

While the recorder is running, press **Ctrl + Shift + Space** to bring it forward. Use **Command + Shift + Space** on macOS. Open **Preferences** to assign another combination or change what happens when you close the window. See [desktop setup](docs/desktop.md) for running from source, OS permissions, local captions and release checks.

## When an upload is interrupted

**My videos** shows available server storage, the per-file limit and the processing queue. If the worker stops, the app shows a warning. A queued upload continues when a worker returns. **Cancel server upload** releases the space reserved for an unfinished video and keeps the local copy. **Discard local copy** deletes files on this device only.

If the server is offline, you can [export the files](docs/desktop.md#save-files-while-offline) from the desktop connection screen after restarting. Anyone using the same operating system profile can save the last connected account's local files until you disconnect.

## How a recording reaches a viewer

- The React recorder runs in Electron and in the web dashboard. It combines the screen with an optional camera circle, compresses the video locally and saves each track in IndexedDB during capture. After **Stop & share**, reopening the same profile with the same account resumes an interrupted upload.
- The NestJS API serves a Next.js static export and the HTTP API on one origin. It checks credentials and quotas before accepting 4 MiB parts. PostgreSQL records the durable offset and queues the completed upload.
- Independent NestJS workers claim jobs with short PostgreSQL locks and renewable leases. FFmpeg outputs H.264 video, optional AAC audio, a poster and a single HLS rendition with an `.m3u8` playlist. After successful conversion, the worker removes the combined input. Optional private sources remain available until the video is deleted.
- The API checks access for the playlist, each segment, poster and WebVTT captions. The media directory or bucket stays private. Playback analytics report play sessions and time played for the owner.
- PostgreSQL notifications and authenticated WebSockets carry cache tags. RTK Query refreshes active subscriptions across tabs and devices.

## Project guide

| Task | Guide |
| --- | --- |
| Configure Compose, S3, R2, backups and worker replicas | [Hosting](docs/hosting.md) |
| Configure a Railway project and create a reusable template | [Railway](.railway/README.md) |
| Integrate another uploader | [Upload protocol](docs/uploads.md) and [local OpenAPI](http://localhost:3080/api/openapi.json) |
| Enable read-only tools with an OAuth provider | [MCP](docs/mcp.md) |
| Develop, run Storybook, test and cut a release | [Contributing](CONTRIBUTING.md) |

## Current limits

The recorder uploads after Stop. [Interrupted drafts](docs/desktop.md#recover-an-interrupted-recording) stay on the device and may be missing recent footage. Keep the profile and local site data until all uploads finish. The server produces one rendition up to 1080p at 30 fps. There is no adaptive bitrate ladder or built-in timeline editor. The optional local speech model is installed separately. Playback counts represent sessions, not unique people.

## License

You can use, modify, distribute and commercially host this software under the [GNU Affero General Public License version 3 only](LICENSE). If you run a modified version over a network, prominently offer its corresponding source to the users of that version at no charge. Set `SOURCE_URL` to the exact source for your deployment. The release image embeds a link to its build commit. Contributions are welcome under the same license.
