CREATE TABLE worker_heartbeats (
 id uuid PRIMARY KEY,
 last_seen timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE videos ADD COLUMN queued_at timestamptz;
UPDATE videos SET queued_at=created WHERE status IN ('queued','processing');

CREATE FUNCTION mark_queue_entry() RETURNS trigger AS $$
BEGIN
 NEW.queued_at := now();
 RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER mark_queue_entry BEFORE UPDATE OF status ON videos
 FOR EACH ROW WHEN (NEW.status='queued' AND OLD.status IS DISTINCT FROM NEW.status)
 EXECUTE FUNCTION mark_queue_entry();
