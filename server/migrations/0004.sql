ALTER TABLE restaurants ADD COLUMN schedule TEXT NOT NULL DEFAULT '[[],[],[],[],[],[],[]]';
ALTER TABLE restaurants ADD COLUMN hours_mode TEXT NOT NULL DEFAULT 'auto';
ALTER TABLE restaurants ADD COLUMN override_until INTEGER NOT NULL DEFAULT 0;
ALTER TABLE restaurants ADD COLUMN schedule_version TEXT NOT NULL DEFAULT 'initial';
ALTER TABLE visits ADD COLUMN service_key TEXT NOT NULL DEFAULT '';
CREATE TABLE media(id TEXT PRIMARY KEY,restaurant_id TEXT NOT NULL REFERENCES restaurants(id),mime TEXT NOT NULL,data TEXT NOT NULL,bytes INTEGER NOT NULL,created TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE INDEX media_tenant ON media(restaurant_id);
