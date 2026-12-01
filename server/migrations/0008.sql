-- Pagamentos recebidos durante a visita (conta dividida, formas diferentes).
-- A mesa só fecha quando a soma cobre o total; cada registro guarda quem recebeu.
CREATE TABLE visit_payments(
 id TEXT PRIMARY KEY,
 restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
 visit_id TEXT NOT NULL REFERENCES visits(id),
 amount INTEGER NOT NULL CHECK(amount>0),
 method TEXT NOT NULL CHECK(method IN ('pix','card','cash')),
 payer TEXT NOT NULL DEFAULT '',
 received_by TEXT NOT NULL,
 received_by_name TEXT NOT NULL DEFAULT '',
 cash_given INTEGER NOT NULL DEFAULT 0,
 created TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX visit_payments_visit ON visit_payments(visit_id);
CREATE TRIGGER guard_visit_payment BEFORE INSERT ON visit_payments BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM visits WHERE id=NEW.visit_id AND restaurant_id=NEW.restaurant_id AND status='open') THEN RAISE(ABORT,'VISIT_CLOSED') END;
END;
CREATE TRIGGER rev_visit_payment_insert AFTER INSERT ON visit_payments BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=NEW.restaurant_id; END;
CREATE TRIGGER rev_visit_payment_delete AFTER DELETE ON visit_payments BEGIN UPDATE restaurants SET rev=rev+1 WHERE id=OLD.restaurant_id; END;
