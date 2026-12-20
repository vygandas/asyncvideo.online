# Upload protocol

Use the server origin with an `Authorization: Bearer av_…` header. Keep the credential out of URLs. The [OpenAPI document](http://localhost:3080/api/openapi.json) is served by every API instance at `/api/openapi.json`.

1. Generate a UUID for the recording and persist it with the original bytes until processing succeeds. POST JSON to `/api/videos` with `id`, `title` and exact byte `size`. Optionally include the expected owner UUID. Repeating the request with the original ID and size returns the current upload state.
2. Read `received` from the response. PUT the next 4,194,304 bytes, or the entire remaining tail, to `/api/videos/{id}/parts/{received}` with `Content-Type: application/octet-stream`. The response contains the committed offset.
3. After a lost response or HTTP 409, read the current offset again. Never append different content to the same ID. A 413 means the source or account quota was exceeded. A 401 means reconnect the device.
4. The last part queues processing. GET `/api/videos/{id}` until `status` becomes `ready` or `failed`. Retry a failed encode with POST `/api/videos/{id}/retry`. For an unlisted video the playable link is `{origin}/watch/{token}`.
5. PUT JSON with a `text` field starting with `WEBVTT` to `/api/videos/{id}/captions` to attach subtitles. PATCH the video with a title or access change. Setting access rotates the token, even when choosing the same access mode. DELETE the video to withdraw it and queue cleanup.

## Live updates

POST `/api/events` with the signed-in session or a device key. Connect a WebSocket at `/events` and send the returned ticket as the first text message within five seconds. Tickets expire after 30 seconds and work once. Each message contains an array of cache tags. Refresh only the data the current user can access. Renew the connection with a fresh ticket after disconnection. Never put the account credential on the socket URL.
