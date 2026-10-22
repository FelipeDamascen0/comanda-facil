CREATE TABLE operators(id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,password TEXT NOT NULL);
CREATE TABLE operator_auth(token TEXT PRIMARY KEY,operator_id TEXT NOT NULL REFERENCES operators(id),expires INTEGER NOT NULL);
CREATE TABLE subscriptions(restaurant_id TEXT PRIMARY KEY REFERENCES restaurants(id),status TEXT NOT NULL CHECK(status IN ('active','suspended')),paid_cents INTEGER NOT NULL DEFAULT 0,starts TEXT NOT NULL,expires TEXT NOT NULL,reference TEXT NOT NULL DEFAULT '',updated TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE TABLE subscription_events(id TEXT PRIMARY KEY,restaurant_id TEXT NOT NULL REFERENCES restaurants(id),operator_id TEXT NOT NULL,action TEXT NOT NULL,paid_cents INTEGER NOT NULL,starts TEXT NOT NULL,expires TEXT NOT NULL,reference TEXT NOT NULL,created TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')));
CREATE INDEX subscription_expiry ON subscriptions(status,expires);
