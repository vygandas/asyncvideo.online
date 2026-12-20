# Desktop recorder

Run `pnpm install --frozen-lockfile` and `pnpm desktop` from the repository root with Node.js 22.20+ and pnpm 10.33.0. Electron downloads its runtime on first use. To produce an installer for the current platform run `pnpm dist:desktop`. Build output goes to `apps/desktop/dist`.

## Linux quick start

Download the Ubuntu artifact from a successful [build on main](https://github.com/vygandas/asyncvideo.online/actions/workflows/check.yml?query=branch%3Amain). Extract the ZIP and open the directory containing the AppImage. Adjust the version in the filename if needed.

~~~sh
chmod +x Asyncvideo-0.1.0.AppImage
./Asyncvideo-0.1.0.AppImage
~~~

If the system reports `Cannot mount AppImage` or denies a FUSE mount, extract the package in a new directory and run the executable directly. These commands work without administrator access.

~~~sh
mkdir -m 700 asyncvideo-0.1.0 &&
  (cd asyncvideo-0.1.0 && ../Asyncvideo-0.1.0.AppImage --appimage-extract >/dev/null) &&
  ./asyncvideo-0.1.0/squashfs-root/asyncvideo
~~~

Keep the extracted directory together. On subsequent launches run `./asyncvideo-0.1.0/squashfs-root/asyncvideo`. Extract each new build into a fresh directory.

For app menu and Wayland integration, use an AppImage integration tool that installs the bundled *online.asyncvideo.recorder.desktop* entry. For a shortcut that works even after quitting, assign a key in your desktop's keyboard settings to the full path of the AppImage or the extracted executable. Clear the app's own shortcut if you use the same combination. Launching again shows the existing recorder.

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

Screen and microphone access are granted by the operating system. On macOS, check Privacy & Security settings and relaunch after changing permissions. On Linux Wayland, a working PipeWire and desktop portal setup is needed. A system picker may offer only the source chosen through the portal. On Windows check microphone privacy settings. The packaged builds are unsigned during development.

## Camera circle

In the desktop recorder or the browser's **New recording** dialog, the camera starts off. Select **Default camera** or a named webcam and allow camera access. The device list may show more names after you grant permission. On macOS, check **Privacy & Security → Camera** if access was denied.

Drag the circle on the placement guide or focus it and use the arrow keys. Hold Shift for larger steps. **Circle size** controls the diameter as a percentage of the shorter edge of the recording. After choosing a screen or window, use the same controls on the live preview, including while paused. Keep the recorder out of the selected window or hide it in the tray during full-screen capture to avoid recording the preview itself.

The recorder combines the camera and screen locally before upload. Viewers see the circle as part of the video. You cannot remove it from an existing recording. Select **Camera off** before recording to share only the screen. The camera is released on stop, when leaving setup, or when hiding the idle recorder in the tray. Hiding an active recording keeps the camera connected.

## Optional local captions

Install FFmpeg and [whisper.cpp](https://github.com/ggml-org/whisper.cpp) with the `whisper-cli` executable on the app's PATH. Download a compatible multilingual model locally. Set `WHISPER_MODEL` to an absolute path, then launch the app from that environment.

```sh
WHISPER_MODEL=/absolute/path/ggml-base.bin pnpm desktop
```

On Windows PowerShell, set `$env:WHISPER_MODEL` before launch. Enable **Local captions** in the recorder and use a microphone. Once the recording is playable the desktop app extracts 16 kHz mono audio in a temporary directory, runs the local model, and sends WebVTT subtitles to the same server. No audio is sent to an AI service. Keep the recorder open until captions finish, then reload the watch page. Caption generation is best-effort. The link still works if transcription fails or the app closes.

## Native release checks

For each platform, select a real window with moving text and narrate it. Check microphone levels, pause and resume, stop via shortcut, disconnect and reconnect during an upload, and verify clipboard delivery. Watch on a signed-out phone. Check speech synchronization, seeking, captions, fullscreen and readability. Replace the link and verify the old playlist and segments stop working. Test locked and private videos with a separate browser profile. These checks complement the synthetic capture tests.
