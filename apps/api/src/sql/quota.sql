SELECT coalesce(sum(size + (
  SELECT coalesce(sum((source->>'size')::bigint),0) FROM jsonb_array_elements(originals) source
)),0) AS used FROM videos WHERE owner=$1 AND NOT deleted
