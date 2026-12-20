CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 email text UNIQUE NOT NULL, password text NOT NULL,
 admin boolean NOT NULL DEFAULT false, disabled boolean NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS credentials (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL,
 digest text UNIQUE NOT NULL,
 name text,
 created timestamptz NOT NULL DEFAULT now(), expires timestamptz,
 CHECK ((name IS NULL) = (expires IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS brand (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 name text NOT NULL DEFAULT 'Asyncvideo', logo text NOT NULL DEFAULT ''
);
INSERT INTO brand DEFAULT VALUES ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS videos (
 id uuid PRIMARY KEY,
 owner uuid NOT NULL,
 title text NOT NULL, created timestamptz NOT NULL DEFAULT now(),
 size bigint NOT NULL CHECK (size > 0),
 received bigint NOT NULL DEFAULT 0 CHECK (received BETWEEN 0 AND size),
 status text NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading','queued','processing','ready','failed')),
 token uuid UNIQUE NOT NULL DEFAULT gen_random_uuid(),
 access text NOT NULL DEFAULT 'unlisted' CHECK (access IN ('unlisted','private','password')),
 password text, CHECK ((access='password') = (password IS NOT NULL)),
 duration real NOT NULL DEFAULT 0,
 captions text, deleted boolean NOT NULL DEFAULT false,
 lease timestamptz, attempt uuid, purge_input boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS library ON videos(owner, created DESC);
CREATE INDEX IF NOT EXISTS jobs ON videos(created) WHERE deleted OR purge_input OR status IN ('queued','processing');

CREATE TABLE IF NOT EXISTS plays (
 video uuid NOT NULL,
 session uuid NOT NULL, seconds integer NOT NULL CHECK(seconds >= 0),
 PRIMARY KEY(video,session)
);
CREATE TABLE IF NOT EXISTS passes (
 digest text PRIMARY KEY, video uuid NOT NULL,
 token uuid NOT NULL, expires timestamptz NOT NULL
);

CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY);
