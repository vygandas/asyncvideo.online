# Desktop recorder

## Install the recorder

Choose your installer from the [latest signed release](https://github.com/vygandas/asyncvideo.online/releases/latest). On a Mac, open **Apple menu → About This Mac**. An Apple M-series chip means Apple silicon. An Intel processor means Intel.

| Platform | Download v0.1.0 | Install |
| --- | --- | --- |
| macOS · Apple silicon | [ARM64 DMG](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/Asyncvideo-0.1.0-arm64.dmg) | Open the disk image and drag Asyncvideo into Applications. |
| macOS · Intel | [x64 DMG](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/Asyncvideo-0.1.0-x64.dmg) | Open the disk image and drag Asyncvideo into Applications. |
| Windows x64 | [EXE installer](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/Asyncvideo-0.1.0.exe) | Verify the publisher is **Solidmatics Inc.** and run the installer. |
| Linux x64 | [AppImage](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/Asyncvideo-0.1.0.AppImage) | [Make it executable](#linux-quick-start) in a writable directory. |

The Mac apps are signed and notarized. The Mac ZIP files are for the updater. Windows may show a reputation warning even for a signed installer. [Verify the signed checksums](releases.md#verify-a-manual-download) using the [release public key](releases/update-public.b64). If verification fails or installation is blocked, keep OS protections enabled and use **New recording** in the web dashboard.

Once installed, [connect to your server](#connect-and-record) with its URL and a device key. If you need a server, see the [hosting guide](hosting.md#prebuilt-server-image).

## Updates

Open **Preferences → Check for updates**. To enable automatic checks, select **Automatically check GitHub for updates** and **Save settings**. Checks are off by default. Choose **Download**, finish any recordings and uploads, then choose **Restart and install**. See [how verified updates work](releases.md#install-and-update-a-signed-release).

### Development builds

Builds from [GitHub Actions](https://github.com/vygandas/asyncvideo.online/actions/workflows/check.yml?query=branch%3Amain) are unsigned and require manual updates. To switch to a stable release, finish uploads, quit from the tray and install the matching package above. Keep your app profile.

## Linux quick start

In the directory containing the verified AppImage, replace `0.1.0` with the version you downloaded and run

~~~sh
chmod +x Asyncvideo-0.1.0.AppImage
./Asyncvideo-0.1.0.AppImage
~~~

On Linux distributions without FUSE, extract the AppImage into a fresh directory.

~~~sh
mkdir -m 700 asyncvideo-0.1.0 &&
  (cd asyncvideo-0.1.0 && ../Asyncvideo-0.1.0.AppImage --appimage-extract >/dev/null) &&
  ./asyncvideo-0.1.0/squashfs-root/asyncvideo
~~~

Keep the extracted directory together. On subsequent launches run `./asyncvideo-0.1.0/squashfs-root/asyncvideo`. Extracted copies require manual updates. Extract each new build into a fresh directory.

For app menu and Wayland integration, use an AppImage integration tool that installs the bundled *online.asyncvideo.recorder.desktop* entry. For a shortcut that works even after quitting, assign a key in your desktop's keyboard settings to the full path of the AppImage or the extracted executable. Clear the app's own shortcut if you use the same combination. Launching again shows the existing recorder.

## Build from source

Clone the [repository](https://github.com/vygandas/asyncvideo.online) and install Node.js 22.20+ and pnpm 10.33.0. Run `pnpm install --frozen-lockfile` and `pnpm desktop` from the repository root. Electron downloads its runtime on first use. To produce an installer for the current platform run `pnpm dist:desktop`. Build output goes to `apps/desktop/dist`.

## Shortcuts and system tray

| Action | Linux and Windows | macOS |
| --- | --- | --- |
| Show the recorder | Ctrl + Shift + Space | Command + Shift + Space |
| Pause or resume | Ctrl + Shift + P | Command + Shift + P |
| Stop and share | Ctrl + Shift + S | Command + Shift + S |

Select **Preferences** in the top right of the recorder or connection screen. Focus **Show recorder**, press a new combination such as Ctrl + Space, then choose **Save settings**. Use the clear button to turn the shortcut off or the reset button to restore the default. A rejected shortcut leaves your previous assignment active. The pause and stop shortcuts are reserved during recording.

With **Keep running in the system tray** enabled, closing the window hides the app. Use the tray menu to show the recorder, pause or stop a recording, or quit. If your desktop hides tray icons, reopen the app from the launcher. Disable the tray setting to quit on close. The built-in launcher shortcut works while the app is running. It never begins recording automatically.

Wayland uses the desktop shortcut portal. A compositor may require permission or reserve a combination. Check [Electron's Linux shortcut notes](https://www.electronjs.org/docs/latest/api/global-shortcut#usage-on-linux) and your desktop keyboard settings if a shortcut appears registered but has no effect.

## Connect and record

1. Sign in on the web. Under **API keys**, issue a key for the person who will own the recordings.
2. Enter the server origin, such as `https://video.example.org`, and the one-time key in the app. Plain HTTP is accepted only on loopback. The app remembers the connection when OS encryption is available. If Linux reports a plaintext key store, the key stays in memory for this session.
3. Choose 2, 4 or 8 Mbps as the capture target. Results depend on the recorder and content. Use high detail for code and fine text. Choose **Test mic** to request microphone permission, see available devices and check the input level. Noise reduction requests echo cancellation, automatic gain control and noise suppression where supported.
4. Choose the screen or window. Use **Pause**, **Resume** and **Stop & share**. During capture the app requests Ctrl or Command + Shift + P for pause/resume and Ctrl or Command + Shift + S for stop. A desktop environment may reserve a shortcut.
5. The recording is stored in this app profile after Stop. Keep the app open for immediate upload and clipboard delivery. If disconnected, reconnect to the same server and account. Use the download icon on a pending recording for a backup. Clearing profile data can remove pending recordings.

Screen and microphone access are granted by the operating system. On macOS, check Privacy & Security settings and relaunch after changing permissions. On Linux Wayland, a working PipeWire and desktop portal setup is needed. A system picker may offer only the source chosen through the portal. On Windows check microphone privacy settings.

## Keep the recorder out of the picture

The desktop picker leaves out the recorder window. When you select an entire screen, the app hides before capture begins. This also applies to portal selections on Wayland, where the system may manage the picker. Use the tray or the pause and stop shortcuts while the recorder is hidden. You can also launch Asyncvideo again to bring it back.

While recording a full screen, clicking the tray icon alone leaves the recording running. Open the tray menu and choose **Pause and show recorder** to adjust the camera. Reopening from the launcher or using the show shortcut also pauses all inputs before the window appears. The timer shows captured time and excludes pauses. Choose **Resume** to hide the window and continue. If you stop while paused, confirm the captured length or cancel and resume. Stopping brings back the library. You can keep using the live controls while capturing a separate application window.

In a browser, choose another tab or window. The recorder [requests that the current tab be excluded](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) on supporting browsers. When the browser identifies a full monitor, a three-second countdown gives you time to switch away or minimize the recorder. Everything visible on that monitor can appear in both the shared video and the separate screen file, including the recorder if you bring it back. Use the browser's stop-sharing control to finish without returning to the recorder.

## Camera circle

In the desktop recorder or the browser's **New recording** dialog, the camera starts off. Select **Default camera** or a named webcam and allow camera access. The device list may show more names after you grant permission. On macOS, check **Privacy & Security → Camera** if access was denied.

Drag the circle on the placement guide or focus it and use the arrow keys. Hold Shift for larger steps. **Circle size** controls the diameter as a percentage of the shorter edge of the recording. After choosing a source, use the same controls on the live preview, including while paused. On desktop, reopen the hidden recorder to adjust the camera during a full-screen capture.

The recorder combines the camera and screen locally before upload. Viewers see the circle as part of the video. You cannot remove it from an existing recording. Select **Camera off** before recording to share only the screen. The camera is released on stop, when leaving setup, or when hiding the idle recorder in the tray. Hiding an active recording keeps the camera connected.

## Keeping separate sources

Leave **Keep separate sources** off to upload one combined recording. Turn it on before capture to keep private, editable inputs on the same server as the shared video. The preference is saved for this server and account on this device. The setting does not activate the camera, microphone or desktop sound. You choose those separately.

| Active input | File you can download |
| --- | --- |
| Screen or window | Screen video before the camera overlay, with no audio |
| Camera | Full webcam frame before cropping, resizing or positioning |
| Microphone | Mic audio alone, with the recorder's noise suppression, gain control and echo cancellation turned off |
| Desktop audio | Shared sound alone, without the microphone mixed in |

**Desktop audio** starts off for each recording. In Electron, system sound can include other apps and notifications even when you select one window. In the [browser share picker](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia), enable audio for a supported tab or screen. A tab may supply only its own sound. If the picker returns no audio track, choose another source or turn off **Desktop audio** to continue. Check [macOS permissions](https://www.electronjs.org/docs/latest/api/desktop-capturer#macos-versions-142-or-higher) and test a short clip first. Headphones help prevent the microphone from picking up speaker sound.

All active tracks start, pause, resume and stop together. They use independent encoders, so check alignment in your editor. The original files preserve what the recorder encoded without server transcoding. Video is compressed at the selected quality. Audio uses PCM in WebM when the device supports it and otherwise uses an available browser audio codec. If your editor needs WAV, run `ffmpeg -i microphone.webm microphone.wav` with your downloaded file name.

Separate files use extra processing power, local storage, bandwidth and server quota. **Stop & share** queues all files locally before upload. If an upload pauses, use the backup buttons to save a copy or reconnect with the same account to resume. After upload, open **My videos → Manage video → Original files**. Only the owner can download through the app, including from devices with that account's API keys. Deleting the video deletes its sources too. Recordings made with the setting off cannot recover hidden screen pixels or the full camera frame.

## Storage and upload limits

**My videos** and the recorder show how much server storage is available and the maximum size for each file. During capture, the recorder adds up the combined recording and any separate inputs. At 85% of the available space or a file limit, the recorder shows a warning. During hidden capture, hover over the tray icon where your desktop supports tooltips. These estimates depend on the most recent response from your server. Other uploads can use the remaining space.

Stop soon after a warning and save the local files if they exceed a limit. Use **Cancel server upload** to release an unfinished reservation. You can still save the files on this device. **Discard local copy** removes the files from the device and leaves any server reservation in place. If processing is delayed, leave the recording in the queue while an administrator checks the worker.

## Incomplete recordings

If an encoder stops unexpectedly or a device disconnects, the recorder keeps the available files on this device for recovery. In **My videos**, use the download button for the combined file and **Save screen**, **Save camera**, or the audio buttons for each available input. Check those files before discarding the local copy. You can upload a saved video through the web dashboard.

For new recordings, if the processed video is more than two seconds shorter than the active timer, the app shows both lengths and keeps the local files. It does not automatically copy a link. The server video remains in the library for review. These safeguards cannot recover time spent paused or missing frames that were never captured.

## Recover an interrupted recording

The recorder requests a chunk of media about once a second from each encoder. It saves those chunks in order in the current profile. If the recorder exits before **Stop & share**, reopen the same desktop profile or sign back into the same server and account in the same browser profile. Open **My videos** to find interrupted drafts. Another tab's active recording stays hidden.

Choose **Save combined** for the shareable video and save each available source separately. Check the files before choosing **Discard draft**. Drafts never upload automatically. To share one after review, upload the saved video explicitly.

An interruption before the first successful write can leave no footage. Delayed encoders, storage pressure or a crash can lose recent frames. The recorder removes incomplete trailing WebM blocks when exporting a draft. Other media formats may require repair. If a local write fails, recording stops and the app attempts backup downloads. Allow downloads, free disk space and check the available files before recording again. Clearing site data or deleting the profile removes local backups.

## Save files while offline

After **Stop & share**, a recording can still be waiting for upload or playback checks. Open **My videos** to save a local copy. If the server is unavailable or your device key was only kept in memory, reopen the desktop app in the same operating system profile. The connection screen offers **Save combined** and a separate button for each available input. Interrupted drafts also appear here.

Saving files leaves the upload queue intact. Reconnect to the same server and account to resume a pending upload under its original ID. A recording held for review keeps its warning. The connection screen cannot publish or discard recordings.

Anyone using the same operating system profile can export local files for the last connected account. **Disconnect** removes that shortcut. Connecting to a different account changes which files are visible. Use separate operating system accounts on shared devices.

## Optional local captions

Install FFmpeg and [whisper.cpp](https://github.com/ggml-org/whisper.cpp) with the `whisper-cli` executable on the app's PATH. Download a compatible multilingual model locally. Set `WHISPER_MODEL` to an absolute path, then launch the app from that environment.

```sh
WHISPER_MODEL=/absolute/path/ggml-base.bin pnpm desktop
```

On Windows PowerShell, set `$env:WHISPER_MODEL` before launch. Enable **Local captions** in the recorder and use a microphone. Once the recording is playable the desktop app extracts 16 kHz mono audio from the combined recording, including any desktop sound. It runs the model locally in a temporary directory and sends WebVTT subtitles to the same server. No audio is sent to an AI service. Keep the recorder open until captions finish, then reload the watch page. Caption generation is best-effort. The link still works if transcription fails or the app closes.

## Native release checks

For each platform, select a real window with moving text and narrate it. Check microphone levels, pause and resume, stop via shortcut, disconnect and reconnect during an upload, and verify clipboard delivery. Watch on a signed-out phone. Check speech synchronization, seeking, captions, fullscreen and readability. Replace the link and verify the old playlist and segments stop working. Test locked and private videos with a separate browser profile. Then enable both source retention and desktop audio. Play a recognizable sound, speak into the microphone and verify that each private file contains the expected input. Check that the signed-out watch page exposes only the combined recording.
