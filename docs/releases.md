# Desktop releases

## Install and update

Choose an installer from a [published GitHub release](https://github.com/vygandas/asyncvideo.online/releases). The [development artifacts](desktop.md#linux-quick-start) built on branches and pull requests are unsigned and have no update feed.

| System | Installation |
| --- | --- |
| Windows x64 | Verify the publisher of the Authenticode-signed EXE and run the NSIS installer. |
| macOS Intel or Apple Silicon | Open the matching x64 or arm64 notarized DMG and drag Asyncvideo into Applications. ZIP archives supply the in-app updater. |
| Linux x64 | Verify the signed checksums below. Make the AppImage executable and run it from a writable directory. Extracted copies require manual replacement. |

Signing identifies a publisher. [Microsoft SmartScreen](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation) can still warn about a new file. Check the publisher and source before continuing. Keep OS protections enabled.

Open **Preferences → Check for updates** to check once. To check automatically, select **Automatically check GitHub for updates** and **Save settings**. Automatic checks start off. When enabled, the app checks while idle on startup and about every 12 hours while open. A dot on Preferences indicates an available or downloaded update.

Choose **Download**, then **Restart and install** and confirm the restart. Choose **Later** to keep working. Checks do not download installers. Quitting normally does not install a pending update. The recorder blocks update actions during capture, pauses, and active upload work. If an update fails verification, keep the current version and check the release source.

The app contacts GitHub for the repository built into this installer. It sends no recording, organization URL or API key. The server configured for uploads cannot change this feed. The app verifies the Ed25519 signature on `updates.json`, checks the repository and stable version, and supplies the signed file size and SHA-512 hash to [electron-updater](https://www.electron.build/v26/docs/features/auto-update/). Only the packaged release has the corresponding public key. An older version will not be installed automatically.

## Verify a manual download

Obtain the publisher's base64 public key through an independently trusted channel. Save it as `UPDATE_PUBLIC_KEY` in your shell. Download `SHA256SUMS`, `SHA256SUMS.sig` and your installer into the same empty folder. With OpenSSL 3 and GNU coreutils, run the following from that folder. Confirm the installer filename matches a verified line before running it.

~~~sh
printf '%s' "$UPDATE_PUBLIC_KEY" | openssl base64 -d -A > update-public.der
openssl pkeyutl -verify -pubin -keyform DER -inkey update-public.der -rawin \
  -in SHA256SUMS -sigfile SHA256SUMS.sig &&
  sha256sum --check --ignore-missing SHA256SUMS
~~~

If either check fails, stop. The checksum list by itself cannot authenticate the release.

## Configure a publisher

Self-hosting an Asyncvideo server does not require code-signing credentials. Only maintainers publishing their own installers need this section. Restrict tag creation, review workflows before tagging, and store credentials in GitHub Actions secrets. Never commit signing material. Configure these repository settings before pushing a stable `vX.Y.Z` tag.

| GitHub setting | Required values |
| --- | --- |
| Secrets for Apple | `CSC_LINK` containing a base64-encoded Developer ID Application certificate and private key in PKCS#12 format, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` |
| Secrets for Windows | `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET` for a principal authorized to sign with the selected Azure Artifact Signing profile |
| Variables for Windows | `AZURE_ENDPOINT`, `AZURE_ACCOUNT`, `AZURE_PROFILE`, `WIN_PUBLISHER_NAME` matching the certificate's common name |
| Update key | `UPDATE_SIGNING_KEY` secret with the base64 PKCS#8 DER private key and `UPDATE_PUBLIC_KEY` variable with the matching base64 SPKI DER public key |

For the platform setup, see [electron-builder signing](https://www.electron.build/v26/docs/features/code-signing/) and [Apple notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution).

To create an Ed25519 keypair once, use an access-controlled folder **outside the checkout**. The following commands use OpenSSL and an authenticated GitHub CLI. Set `REPOSITORY` to your own `owner/repo`. Back up the private key securely and publish only the public key for users to verify.

~~~sh
umask 077
openssl genpkey -algorithm ED25519 -out update-private.pem
openssl pkey -in update-private.pem -outform DER | openssl base64 -A |
  gh secret set UPDATE_SIGNING_KEY --repo "$REPOSITORY"
openssl pkey -in update-private.pem -pubout -outform DER | openssl base64 -A > update-public.b64
gh variable set UPDATE_PUBLIC_KEY --repo "$REPOSITORY" < update-public.b64
~~~

Keep the update key stable across releases. To rotate it, publish a transition release with the new public key in the installer and the previous key signing that update, or distribute a verified manual installer. The current workflow checks that both keys match. A transition requires a separately reviewed workflow change.

## Validate a release

1. Run `pnpm check` and `pnpm dist:desktop`. On Linux with Xvfb, run `sh scripts/virtual-display.sh pnpm exec node scripts/test-updater.mjs`. It builds a temporary AppImage with an ephemeral public key, rejects a modified feed, accepts a signed update and checks opt-in and idle behavior. It never publishes or installs the test update.
2. Check the [desktop workflow](../.github/workflows/desktop.yml) for the exact commit. All native runners open the packaged app and exercise Preferences. Complete the [native recording checklist](desktop.md#native-release-checks) on each supported OS.
3. The [tag workflow](../.github/workflows/release.yml) validates credentials, signs and verifies the Windows installer and app, verifies notarization for both macOS ZIP apps and disk images, and tests the AppImage. Missing credentials or an incomplete artifact set fail the release. The publish job signs the update manifest and checksums, publishes the corresponding GHCR image, uploads the files to a draft and then makes it public.
4. Verify a fresh install and an upgrade from the previous release on each OS. Confirm an active recording or upload prevents restarting, choosing **Later** keeps the app open, and completing a restart retains the connection and local recordings. Check unsigned development builds have no update controls.
