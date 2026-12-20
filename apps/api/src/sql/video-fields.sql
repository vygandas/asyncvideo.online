id,title,created,token,status,originals AS "originalList",access,received::float8,size::float8,duration,captions IS NOT NULL AS captions,
 (SELECT count(*)::int FROM plays WHERE video=v.id) AS views,
 (SELECT coalesce(sum(seconds),0)::float8 FROM plays WHERE video=v.id) AS seconds
