# Upload protocol

Use the server origin with an `Authorization: Bearer av_…` header. Keep the credential out of URLs. The [OpenAPI document](http://localhost:3080/api/openapi.json) is served by every API instance at `/api/openapi.json`.

1. Generate a UUID for the recording and persist it with the original bytes until processing succeeds. POST JSON to `/api/videos` with `id`, `title` and exact byte `size`. Optionally include the expected owner UUID. Repeating the request with the original ID, size and source manifest returns the current upload state.
2. Read `received` from the response. PUT the next 4,194,304 bytes, or the entire remaining tail, to `/api/videos/{id}/parts/{received}` with `Content-Type: application/octet-stream`. The response contains the committed offset.
3. After a lost response or HTTP 409, read the current offset again. Never append different content to the same ID. A 413 means the source or account quota was exceeded. A 401 means reconnect the device.
4. The last part queues processing. GET `/api/videos/{id}` until `status` becomes `ready` or `failed`. Retry a failed encode with POST `/api/videos/{id}/retry`. For an unlisted video the playable link is `{origin}/watch/{token}`.
5. PUT JSON with a `text` field starting with `WEBVTT` to `/api/videos/{id}/captions` to attach subtitles. PATCH the video with a title or access change. Setting access rotates the token, even when choosing the same access mode. DELETE the video to withdraw it and queue cleanup.

## Check storage and processing

GET `/api/upload-status` with a browser session or device key. The response describes the signed-in account. Refresh it before a new upload and periodically while waiting for processing. The server checks limits again when it reserves a recording, so concurrent uploads can change the result.

| Field | Meaning |
| --- | --- |
| `maxFileBytes` | Limit for each individual file, including private sources |
| `quotaBytes` | Total account allocation |
| `usedBytes` | Full sizes reserved for combined videos and originals, including incomplete uploads |
| `availableBytes` | Bytes remaining for new reservations, floored at zero |
| `queuedCount` | This account's queued and actively processing recordings |
| `oldestQueuedSeconds` | Seconds since the oldest pending job entered the queue, zero when empty. Jobs already pending during upgrade use the recording creation time. |
| `workerAgeSeconds` | Age of the latest deployment-wide worker heartbeat, or `null` if no worker is registered |
| `isStalled` | No registered worker, latest heartbeat older than 45 seconds, or an expired processing lease for this account |

Workers register on startup, report every ten seconds even while idle and unregister on graceful shutdown. A worker crash takes time to detect. The API's `/health` check can remain green during this interruption. If a recording is queued, keep its ID and local copy and restart the worker with the same database and storage settings. Processing resumes from server-side input without another upload.

## Cancel an incomplete upload

Stop sending parts and wait for outstanding requests to finish. DELETE `/api/videos/{id}/upload` cancels a recording while the combined file is still incomplete. HTTP 200 returns `{}`, releases the entire reservation immediately and queues all partial files for deletion. A retry of the original POST returns 410.

If the last combined part committed first, cancellation returns 409 and keeps the recording, including when private sources are unfinished. Use the normal DELETE on `/api/videos/{id}` only when the owner explicitly chooses to delete the recording. A missing or unowned upload returns 404. An already retired ID returns 410. Never treat a network failure as confirmation of cancellation.

## Before sharing

Keep the local copy until the combined file and every requested original have matching byte counts. The recorder compares captured time with the processed duration. It also checks the served VOD playlist and the transport packets of its first and last segments. Unlisted playback is checked without credentials. A final status read confirms the share token and access setting have not changed. These checks sample playback. They cannot detect every missing middle segment or guarantee future availability.

If playback cannot be verified, keep the backup. The recorder retries automatically and offers local downloads. Restoring storage lets the same ID complete without sending the recording again. Multiple tabs in one profile take turns on each upload.

## Deleted recordings

HTTP 410 on POST means the recording was deleted. Stop retrying, keep any local backup and do not generate a replacement ID automatically. The server keeps a permanent record of each upload UUID, with no owner or recording details in that record. During the upgrade it registers all IDs still in the database, including those waiting for cleanup. It cannot identify IDs already purged before the upgrade.

The recorder saves the server acknowledgement before sending the first bytes. On restart it requests the existing upload by ID. A missing acknowledged upload or a missing ID from an older recorder stays on the device for manual export. This also applies to legacy recordings saved entirely offline. To share one, save the file, check the intended audience and start a new upload explicitly.

## Optional private files

Omit `originalList` for one combined video. To retain sources, include it in the initial POST and each retry. Reserve one screen and at most one each of camera, microphone and desktop sound. Each object declares a unique `kind`, a container (`webm`, `mp4` or `ogg`) and the exact byte count. For example, a recording with the microphone off and desktop sound on could use this request.

```json
{
  "id": "bf14c2cf-18a3-4f4e-8ec2-4c95460228e9",
  "title": "Product walkthrough",
  "size": 3024000,
  "originalList": [
    { "kind": "screen", "format": "webm", "size": 2680000 },
    { "kind": "desktop", "format": "webm", "size": 524000 }
  ]
}
```

Check that the server acknowledges every reservation. PUT each file to `/api/videos/{id}/originals/{kind}/parts/{received}` with the same part size, content type and retry rules as the combined file. Each entry has its own `received` offset. The API checks the per-file limit and reserves the entire set against the account quota up front.

The combined upload can become playable while private uploads continue. Keep the local files until the video is ready and every source has `received === size`. GET `/api/videos/{id}/originals/{kind}` with the owner's session or key to download a completed file. The watch API does not expose these files or their metadata. DELETE on the video withdraws access to all of them.

## Live updates

POST `/api/events` with the signed-in session or a device key. Connect a WebSocket at `/events` and send the returned ticket as the first text message within five seconds. Tickets expire after 30 seconds and work once. Each message contains an array of cache tags. Refresh only the data the current user can access. Renew the connection with a fresh ticket after disconnection. Never put the account credential on the socket URL.
