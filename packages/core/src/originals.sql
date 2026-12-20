ALTER TABLE videos ADD COLUMN originals jsonb NOT NULL DEFAULT '[]';
CREATE TRIGGER source_change AFTER UPDATE OF originals ON videos
 FOR EACH ROW WHEN (OLD.originals IS DISTINCT FROM NEW.originals)
 EXECUTE FUNCTION notify_change();
