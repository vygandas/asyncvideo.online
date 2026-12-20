ALTER TABLE credentials DROP CONSTRAINT IF EXISTS credentials_owner_fkey;
ALTER TABLE videos DROP CONSTRAINT IF EXISTS videos_owner_fkey;
ALTER TABLE plays DROP CONSTRAINT IF EXISTS plays_video_fkey;
ALTER TABLE passes DROP CONSTRAINT IF EXISTS passes_video_fkey;

CREATE TABLE socket_tickets (
 digest text PRIMARY KEY,
 owner uuid NOT NULL,
 expires timestamptz NOT NULL DEFAULT now()+interval '30 seconds'
);

CREATE FUNCTION notify_change() RETURNS trigger AS $$
DECLARE
 subject uuid;
 tag text;
BEGIN
 IF TG_TABLE_NAME='videos' THEN
  tag := 'Videos';
  subject := coalesce(NEW.owner, OLD.owner);
  IF TG_OP='DELETE' THEN
   DELETE FROM plays WHERE video=OLD.id;
   DELETE FROM passes WHERE video=OLD.id;
  END IF;
 ELSIF TG_TABLE_NAME='plays' THEN
  tag := 'Videos';
  SELECT owner INTO subject FROM videos WHERE id=NEW.video;
 ELSIF TG_TABLE_NAME='credentials' THEN
  IF coalesce(NEW.name, OLD.name) IS NULL THEN RETURN NULL; END IF;
  tag := 'Keys';
  subject := coalesce(NEW.owner, OLD.owner);
 ELSIF TG_TABLE_NAME='brand' THEN
  tag := 'Brand';
 ELSIF TG_TABLE_NAME='users' THEN
  tag := 'Users';
 END IF;
 PERFORM pg_notify('asyncvideo_change',json_build_object('schema',TG_TABLE_SCHEMA,'owner',subject,'tag',tag)::text);
 RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER video_change AFTER INSERT OR DELETE OR UPDATE OF title, access, deleted, status, captions ON videos FOR EACH ROW EXECUTE FUNCTION notify_change();
CREATE TRIGGER play_change AFTER INSERT OR UPDATE ON plays FOR EACH ROW EXECUTE FUNCTION notify_change();
CREATE TRIGGER user_change AFTER INSERT OR UPDATE ON users FOR EACH ROW EXECUTE FUNCTION notify_change();
CREATE TRIGGER key_change AFTER INSERT OR DELETE ON credentials FOR EACH ROW EXECUTE FUNCTION notify_change();
CREATE TRIGGER brand_change AFTER UPDATE ON brand FOR EACH ROW EXECUTE FUNCTION notify_change();
