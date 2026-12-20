# Back up and restore Asyncvideo

A recovery point needs **PostgreSQL and the matching media tree**. The database holds accounts, device key digests, access rules, share tokens, upload offsets, retired recording IDs, queue state, captions and analytics. The media tree holds unfinished inputs, HLS playlists and segments, posters and private originals. Drafts that have never reached the server live only on the recorder.

Pick a backup interval based on how much new work your team could lose. Keep encrypted copies outside the deployment, restrict access and set a retention period that accounts for deleted recordings. Store deployment settings, credentials and encryption keys separately in your secrets manager. Save the exact server image or source commit, database version and backup time with each snapshot.

## Create a consistent snapshot

These commands assume the supplied Compose project, the default database name, a private media volume and a Linux shell. Replace the backup destination with a private mounted filesystem outside the checkout. Check available space before starting. Arrange a maintenance window, finish in-flight recordings and wait for encodes to complete. Prevent all writers, including other API and worker replicas, from restarting during the copy. Leave PostgreSQL running.

```sh
set -eu
umask 077
snapshot=$(mktemp -d /mnt/backups/asyncvideo-XXXXXXXX)
date -u > "$snapshot/created"
docker compose images > "$snapshot/images"
docker compose stop api worker
docker compose ps
docker compose exec -T postgres pg_dump -U asyncvideo --format=custom asyncvideo > "$snapshot/database.dump"
docker compose exec -T postgres pg_restore --list < "$snapshot/database.dump" > "$snapshot/contents"
```

For the Compose volume, copy the **whole** tree with the stopped application's image.

```sh
docker compose run --rm --no-deps -T api tar -C /data -cf - . > "$snapshot/media.tar"
```

For an S3-compatible deployment, replace the volume command with the following steps. Use a configured AWS CLI profile for the private source bucket. For R2 or another custom endpoint, include `--endpoint-url "$S3_ENDPOINT"` on each AWS CLI command. Keep the bucket prefix exactly as shown. A backup of the empty local volume would omit the videos.

```sh
mkdir "$snapshot/media"
aws s3 sync "s3://$S3_BUCKET/asyncvideo/" "$snapshot/media/" --only-show-errors
tar -C "$snapshot/media" -cf "$snapshot/media.tar" .
```

For a managed PostgreSQL deployment, use `pg_dump --format=custom` with the managed connection and matching client tools in place of Compose. For a directly mounted `DATA_DIR`, archive it with `tar -C "$DATA_DIR" -cf "$snapshot/media.tar" .`. Keep both stores quiescent until both copies finish.

Verify the archive, record checksums and resume service. If a command fails, mark that recovery point unusable. Before resuming writes, decide whether to restart the whole snapshot. Do not mix copies from different attempts.

```sh
tar -tf "$snapshot/media.tar" > /dev/null
(cd "$snapshot" && sha256sum database.dump media.tar > SHA256SUMS)
docker compose start api worker
curl -fsS --retry 20 --retry-delay 1 --retry-all-errors http://127.0.0.1:3080/health
```

## Restore on a separate host

Use a **fresh, isolated deployment** with empty volumes, an empty database, the same server image and a compatible PostgreSQL version. Keep it off public DNS and block public access. Never attach a rehearsal to the live media store. A restored worker can delete objects listed for cleanup in the snapshot.

1. Copy the archives and their trusted checksums to the recovery host. Check out the matching Compose files, load the saved image, run `node scripts/setup-local.mjs` once in the new checkout and set `ASYNCVIDEO_IMAGE` if needed. Keep the loopback origin for the rehearsal. Use fresh database credentials. Restored users retain their original login credentials.
2. Point `snapshot` at the trusted backup. Check both files before importing either. Start only PostgreSQL and restore into its empty application database.

```sh
set -eu
snapshot=/mnt/backups/asyncvideo-REPLACE
(cd "$snapshot" && sha256sum -c SHA256SUMS)
docker compose up -d --wait postgres
docker compose exec -T postgres pg_restore -U asyncvideo --exit-on-error --single-transaction --no-owner --no-acl -d asyncvideo < "$snapshot/database.dump"
```

3. Restore the media before starting the API or workers. For the default Compose volume, keep `S3_BUCKET` unset.

```sh
docker compose run --rm --no-deps -T api sh -ec 'test -z "$(ls -A /data)" && tar -C /data -xf -' < "$snapshot/media.tar"
```

For S3, use a **new, empty, private** destination bucket with separate credentials. Set `RESTORE_BUCKET` to that destination. Replace the volume restore command with the following, then configure the new API and workers to use that bucket and endpoint.

```sh
restore_media=$(mktemp -d)
tar -C "$restore_media" -xf "$snapshot/media.tar"
aws s3 sync "$restore_media/" "s3://$RESTORE_BUCKET/asyncvideo/" --only-show-errors
```

4. Start the isolated services and inspect logs for migration or storage errors. Allow any interrupted processing lease to expire before checking the queue.

```sh
docker compose up -d --no-build --wait api worker
docker compose logs --tail 100 api worker
curl -fsS http://127.0.0.1:3080/health
```

## Verify before reopening access

- Sign in as a restored user. Check titles, access settings, captions and analytics. Download an original as its owner and compare its checksum with the source. Check the same URL signed out.
- In a clean browser profile, open a known unlisted watch path on the recovery origin, play through the last segment and seek. Confirm a password-protected link still prompts and a private link stays inaccessible.
- Check a link revoked **before** the snapshot. Its watch API, playlist and segments should return HTTP 404. Upload a short synthetic clip and confirm the worker produces playable media.
- A rollback can restore links, credentials and videos revoked **after** the snapshot. Review subsequent changes, repeat deletions and revocations, and rotate affected credentials before exposing the recovered instance. Preserve the old system for investigation with writes disabled. If verification fails, keep the restored instance isolated and try a fresh target and a verified pair of archives.
- Record the snapshot time, restore duration, application version and checks performed. When promoting a verified recovery, configure the original HTTPS origin and switch traffic to the new deployment. Keep only one active deployment writing to those stores.

## Automated rehearsal

From a checkout with dependencies installed, Docker, FFmpeg and tar, run `pnpm test:restore`. This is also part of `pnpm verify`. It starts a disposable PostgreSQL 17 container, an API and a worker on loopback with temporary media. It creates a synthetic recording and original, rotates the link and retires a separate upload. It stops both writers, dumps PostgreSQL and archives the media, then restores to a second database and a fresh directory. It decodes the full restored HLS through HTTP, compares the owner download byte for byte and confirms that the retired ID and revoked link remain unusable. It uses no deployment credentials or production files. Rehearse your own snapshot and bucket recovery separately.
