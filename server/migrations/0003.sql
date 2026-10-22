CREATE INDEX visits_tenant ON visits(restaurant_id,status);
CREATE INDEX products_tenant ON products(restaurant_id,category);
CREATE INDEX payments_tenant_date ON payments(restaurant_id,created);
CREATE INDEX calls_tenant ON calls(restaurant_id,done);
CREATE INDEX audit_tenant ON audit(restaurant_id,id);
