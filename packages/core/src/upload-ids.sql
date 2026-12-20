CREATE TABLE upload_ids (id uuid PRIMARY KEY);

CREATE FUNCTION reserve_upload_id() RETURNS trigger AS $$
BEGIN
 INSERT INTO upload_ids (id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RETURN NULL; END IF;
 RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reserve_upload_id BEFORE INSERT ON videos
 FOR EACH ROW EXECUTE FUNCTION reserve_upload_id();

INSERT INTO upload_ids (id) SELECT id FROM videos;
