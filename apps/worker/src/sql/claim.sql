WITH candidate AS (
  SELECT id,attempt AS previous FROM videos
   WHERE (deleted OR purge_input OR status IN ('queued','processing'))
     AND (lease IS NULL OR lease<now())
   ORDER BY deleted DESC,created FOR UPDATE SKIP LOCKED LIMIT 1
 )
 UPDATE videos v SET
  status=CASE WHEN deleted OR purge_input THEN status ELSE 'processing' END,
  lease=now()+interval '2 minutes',
  attempt=CASE WHEN deleted OR purge_input THEN attempt ELSE gen_random_uuid() END
 FROM candidate c WHERE v.id=c.id
 RETURNING v.id,v.size,v.deleted,v.purge_input,v.attempt,c.previous
