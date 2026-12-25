ALTER TABLE reservations ADD COLUMN idempotency_key TEXT;
CREATE UNIQUE INDEX reservations_idempotency ON reservations(account_id,idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX reservations_pending ON reservations(state,created_at);
