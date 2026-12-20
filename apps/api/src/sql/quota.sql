SELECT
 coalesce(sum(size + (
   SELECT coalesce(sum((source->>'size')::bigint),0) FROM jsonb_array_elements(originals) source
 )),0)::float8 AS "usedBytes",
 (count(*) FILTER (WHERE status IN ('queued','processing')))::int AS "queuedCount",
 greatest(0, floor(extract(epoch FROM now() - (
   min(queued_at) FILTER (WHERE status IN ('queued','processing'))
 ))))::int AS "oldestQueuedSeconds",
 coalesce(bool_or(status='processing' AND lease<now()),false) AS "isLeaseExpired",
 (
   SELECT greatest(0, floor(extract(epoch FROM now() - last_seen)))::int
   FROM worker_heartbeats ORDER BY last_seen DESC LIMIT 1
 ) AS "workerAgeSeconds"
FROM videos WHERE owner=$1 AND NOT deleted
