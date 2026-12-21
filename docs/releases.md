# Asyncvideo releases

## Automatic patches

Merging a product PR into `main` starts a [signed release](../.github/workflows/release.yml) once the push checks for that exact commit pass. Releases queue one at a time. Each job identifies the merged PR by its target repository, branch and merge SHA. It inspects all changed files, including original names of renamed files. App and package sources, runtime assets, package manifests, lockfiles, Docker, Compose and deployment changes qualify. Manifest and lockfile changes count even when the dependency is a development tool because they affect the build. Direct pushes and changes limited to docs, CI, tests, stories or unrelated developer tooling skip publication. See [the file rules](../scripts/plan-patch.mjs).

For example, the first eligible merge after `v0.1.0` builds `v0.1.1`. The tag sets the version embedded in the installers and signed update manifest. The source package version remains the baseline for development builds. A [release notes template](../scripts/patch-notes.template.md) combines the PR title and comparison link with versioned downloads and installation instructions. The workflow checks the release history again before creating an annotated tag on the merge commit. The same run publishes GitHub downloads and the matching container image. It then downloads each asset without credentials, compares the bytes with the signed build, checks the Latest update feed and verifies the source and container revisions. If this final check fails, the release is already public. Investigate access and file integrity before announcing it.

Review product PR titles, workflow changes and dependency updates before merging. Protect the main branch and release tags. Tag rules must allow the release workflow to create new stable tags. To check a published version, follow [Validate a release](#validate-a-release). After a failure before tagging, resolve the issue and rerun the release if the commit is still eligible. If a draft already exists, inspect its run, commit, image, tag status and signed checksums before retrying. The workflow verifies a draft before creating an automatic tag. Resume only after verifying the exact signed files. Never move an existing tag. Later automatic releases stop when the latest published version and stable tags disagree.

## Prepare a version

Use the following steps for a separately planned manual version or developer preview. Automatic patches need no manual version commit.

1. Pick a fresh semantic version. Update `apps/desktop/package.json` and write `docs/releases/v<version>.md` in the same commit. Use the [first stable notes](releases/v0.1.0.md) as a layout example. Cover user-visible changes, supported platforms, installation, upgrades, limitations, download verification and feedback. Use links pinned to that version. Check each filename against the release output. For stable releases link to the tagged GHCR image and include signature verification instructions.
2. Run the [validation steps](#validate-a-release). Push the reviewed version preparation commit directly to main. Merging a PR that changes the desktop manifest would trigger a patch release. Wait for the **Check** push run to finish successfully for that exact commit, including all three native runners and the server. A branch artifact is a temporary development build.
3. Use one of the two paths below. Keep release tags immutable. Fix a published build with a new patch or preview number. Before announcing it, verify the release page, each download, hashes, matching source and server access while signed out. Update the README and desktop and hosting guides to point directly to those verified downloads.

### Developer preview

Set a version such as `0.1.0-preview.1`. Run **Actions → Draft preview → Run workflow → main** while the checked server artifact is still available. The [workflow](../.github/workflows/preview.yml) stages four desktop downloads, the Linux AMD64 server image and `SHA256SUMS`. It compares the uploaded files with local SHA-256 digests and leaves a **draft**. The download links in the notes become live when published.

Review the draft and its target commit. Never publish an unsigned build without explicit owner approval. If approved, create and push the matching annotated preview tag on that exact commit, publish as a **pre-release** and leave **Latest** off. Preview packages receive manual updates. The checksums detect damaged files and do not authenticate the publisher. Keep OS protections enabled.

### Stable release

Finish [signing setup](#configure-a-publisher) first. Pushing a stable tag **publishes automatically**. Set `TAG` to a new stable tag such as `v0.1.0` and `COMMIT` to the verified full main commit SHA. When authorized, run

~~~sh
git tag -a "$TAG" "$COMMIT" -m "Asyncvideo $TAG"
git push origin "refs/tags/$TAG"
~~~

Watch the **Release** workflow through completion. Inspect the published installers and update files, verify signatures and pull the matching `ghcr.io/<owner>/<repo>:<tag>` image anonymously. A failed upload check should leave a draft for inspection.

## Install and update a signed release

Choose an installer from a [published GitHub release](https://github.com/vygandas/asyncvideo.online/releases). The [development artifacts](desktop.md#development-builds) built on branches and pull requests are unsigned and have no update feed.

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

Download the key, signature and checksums from the same version as your installer or server archive. [Latest](https://github.com/vygandas/asyncvideo.online/releases/latest) has the current files.

For example, to verify v0.1.0, save the [v0.1.0 public key](https://raw.githubusercontent.com/vygandas/asyncvideo.online/v0.1.0/docs/releases/update-public.b64) as `update-public.b64`. Confirm its contents with Solidmatics Inc. through an independently trusted channel. Place [SHA256SUMS](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/SHA256SUMS), [SHA256SUMS.sig](https://github.com/vygandas/asyncvideo.online/releases/download/v0.1.0/SHA256SUMS.sig) and the installer or server archive in the same empty folder. With OpenSSL 3 and GNU coreutils, run

~~~sh
openssl base64 -d -A -in update-public.b64 -out update-public.der &&
openssl pkeyutl -verify -pubin -keyform DER -inkey update-public.der -rawin \
  -in SHA256SUMS -sigfile SHA256SUMS.sig &&
  sha256sum --check --ignore-missing SHA256SUMS
~~~

Proceed only if the signature verifies and the output shows `OK` for the exact filename you downloaded. The checksum list by itself cannot authenticate the release.

## Configure a publisher

Self-hosting an Asyncvideo server does not require code-signing credentials. Only maintainers publishing their own installers need this section. Restrict tag creation, review workflows before tagging, and store credentials in GitHub Actions secrets. Never commit signing material. Configure these repository settings before pushing a stable `vX.Y.Z` tag.

| GitHub setting | Required values |
| --- | --- |
| Secrets for Apple | `CSC_LINK` containing a base64-encoded Developer ID Application certificate and private key in PKCS#12 format, `CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` |
| Variables in the `windows-signing` environment | `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_ENDPOINT`, `AZURE_ACCOUNT`, `AZURE_PROFILE`, `WIN_PUBLISHER_NAME` |
| Update key | `UPDATE_SIGNING_KEY` secret with the base64 PKCS#8 DER private key and `UPDATE_PUBLIC_KEY` variable with the matching base64 SPKI DER public key |

### Windows

1. Select the intended directory and a [paid Azure subscription](https://learn.microsoft.com/en-us/azure/artifact-signing/faq). Free, trial and sponsored subscriptions are ineligible. Under **Subscriptions → Resource providers**, register `Microsoft.CodeSigning`.
2. Follow the [Artifact Signing quickstart](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart). Create a signing account, assign the identity verifier role and complete **Public Trust** identity validation. Check the representative's name against their ID before submitting. After approval, create a **Public Trust** certificate profile. Copy the regional HTTPS endpoint, account name, profile name and exact publisher common name into the corresponding environment variables.
3. In GitHub, create the `windows-signing` environment. Allow only the `main` branch and numeric release tags. For example, the tag rule `v[0-9].[0-9].[0-9]` covers single-digit components. Add rules for longer components as needed. Protect pushes to main and release tags since workflows on these refs can sign binaries.
4. Create a dedicated user-assigned managed identity in Azure. Grant it [Artifact Signing Certificate Profile Signer](https://learn.microsoft.com/en-us/azure/artifact-signing/tutorial-assign-roles) at the scope of the individual certificate profile. Set `AZURE_TENANT_ID` and `AZURE_CLIENT_ID` to the identity's tenant and client IDs.
5. Add a [federated credential](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-azure) to that identity. Use issuer `https://token.actions.githubusercontent.com` and audience `api://AzureADTokenExchange`. For GitHub's default subject, read the repository's `sub_claim_prefix` with `gh api repos/OWNER/REPO/actions/oidc/customization/sub` and append `:environment:windows-signing`. Preserve the numeric owner and repository IDs when present. GitHub obtains temporary Azure credentials during each signing job.

Run [Test Windows signing](../.github/workflows/windows-signing.yml) manually from **main**. The Windows runner uses the real publisher and a temporary update key for version `0.0.0`. It verifies both Authenticode signatures, timestamps and publisher names. It installs the package, checks that the installed executable matches the signed one and launches the recorder to test update preferences. The manual run uploads no packages and creates no release or tag.

Find the certificate history in **Artifact Signing account → Certificate Profiles → your profile**. [Azure manages the private key and automatically renews the signing certificates](https://learn.microsoft.com/en-us/azure/artifact-signing/concept-certificate-management). Maintain access to the Azure directory and renew the organization validation before it expires. Keep separate backups of the Apple and update signing keys.

### macOS

1. With an active [Apple Developer Program membership](https://developer.apple.com/help/account/membership/program-enrollment/), the Account Holder creates a [Developer ID Application](https://developer.apple.com/help/account/certificates/create-developer-id-certificates/) certificate for distribution outside the App Store. Use a fresh [certificate signing request](https://developer.apple.com/help/account/certificates/create-a-certificate-signing-request/) and retain its matching private key. Only the request goes to Apple.
2. Download the certificate. Export the certificate and matching private key as a password-protected `.p12` from Keychain Access. Back up the signing identity securely. Set `CSC_KEY_PASSWORD` to the export password. Send the encoded identity directly to GitHub from a trusted machine with `openssl base64 -A -in developer-id.p12 | gh secret set CSC_LINK --repo "$REPOSITORY"`.
3. Set the Apple Account email, team ID and a dedicated [app-specific password](https://support.apple.com/en-us/102654) for [notarization](https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution). Keep the Apple Account password out of CI.

To check these five secrets before a release, run [Test macOS signing](../.github/workflows/macos-signing.yml) from **Actions → Run workflow → main**. This uses the real signing identity and submits both Mac apps and both disk images to Apple. It checks each architecture, the publisher, camera and microphone entitlements, stapled tickets and Gatekeeper. The runner also opens the native app and checks update preferences. Test packages use version `0.0.0` and a temporary update key. They stay on the disposable runner. This workflow creates no tag, release or downloadable artifact.

### Update signatures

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
3. The [tag workflow](../.github/workflows/release.yml) validates credentials, signs and verifies the Windows installer and app, verifies notarization for both macOS ZIP apps and disk images, and tests the AppImage. Missing credentials or an incomplete artifact set fail the release. The publish job signs the update manifest and checksums, verifies the draft uploads, pushes the corresponding GHCR image, creates the automatic patch tag if needed and publishes the release.
4. Verify a fresh install and an upgrade from the previous release on each OS. Confirm an active recording or upload prevents restarting, choosing **Later** keeps the app open, and completing a restart retains the connection and local recordings. Check unsigned development builds have no update controls.
