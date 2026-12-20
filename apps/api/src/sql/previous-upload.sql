SELECT owner, size, originals, coalesce(deleted, true) AS deleted
  FROM upload_ids LEFT JOIN videos USING (id)
 WHERE id=$1
