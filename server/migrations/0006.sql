-- Pix na conta, login rápido por PIN, fotos fora do banco (R2) e sinal leve de mudanças.
ALTER TABLE restaurants ADD COLUMN pix_key TEXT NOT NULL DEFAULT '';
ALTER TABLE restaurants ADD COLUMN pix_name TEXT NOT NULL DEFAULT '';
ALTER TABLE restaurants ADD COLUMN pix_city TEXT NOT NULL DEFAULT '';
ALTER TABLE restaurants ADD COLUMN rev INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN pin_hash TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX users_pin ON users(restaurant_id,pin_hash) WHERE pin_hash!='';
ALTER TABLE media ADD COLUMN storage TEXT NOT NULL DEFAULT 'd1';
CREATE TRIGGER rev_order_insert AFTER INSERT ON orders BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=NEW.restaurant_id; END;
CREATE TRIGGER rev_order_update AFTER UPDATE ON orders BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=NEW.restaurant_id; END;
CREATE TRIGGER rev_call_insert AFTER INSERT ON calls BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=NEW.restaurant_id; END;
CREATE TRIGGER rev_call_update AFTER UPDATE ON calls BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=NEW.restaurant_id; END;
CREATE TRIGGER rev_visit_insert AFTER INSERT ON visits BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=NEW.restaurant_id; END;
CREATE TRIGGER rev_visit_update AFTER UPDATE ON visits BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=NEW.restaurant_id; END;
CREATE TRIGGER rev_participant_insert AFTER INSERT ON participants BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=(SELECT restaurant_id FROM visits WHERE id=NEW.visit_id); END;
CREATE TRIGGER rev_participant_update AFTER UPDATE ON participants BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=(SELECT restaurant_id FROM visits WHERE id=NEW.visit_id); END;
CREATE TRIGGER rev_table_insert AFTER INSERT ON tables BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=NEW.restaurant_id; END;
CREATE TABLE devices(token TEXT PRIMARY KEY,restaurant_id TEXT NOT NULL REFERENCES restaurants(id),name TEXT NOT NULL,created TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE INDEX devices_tenant ON devices(restaurant_id);
