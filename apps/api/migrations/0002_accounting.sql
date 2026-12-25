CREATE TABLE accounts (id TEXT PRIMARY KEY, daily_limit INTEGER NOT NULL CHECK(daily_limit > 0), monthly_limit INTEGER NOT NULL CHECK(monthly_limit > 0), minute_limit INTEGER NOT NULL CHECK(minute_limit > 0), credit_balance INTEGER NOT NULL CHECK(credit_balance >= 0));
CREATE TABLE reservations (id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id), tool_id TEXT NOT NULL, day TEXT NOT NULL, month TEXT NOT NULL, minute TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('reserved','succeeded','failed')), created_at INTEGER NOT NULL);
CREATE INDEX reservations_day ON reservations(account_id,day);
CREATE INDEX reservations_month ON reservations(account_id,month);
CREATE INDEX reservations_minute ON reservations(account_id,minute);
CREATE TABLE audit_log (id TEXT PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TRIGGER check_reservation BEFORE INSERT ON reservations
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM accounts WHERE id=NEW.account_id) THEN RAISE(ABORT,'ACCOUNT_REQUIRED') END;
 SELECT CASE WHEN (SELECT COUNT(*) FROM reservations WHERE account_id=NEW.account_id AND day=NEW.day)>=(SELECT daily_limit FROM accounts WHERE id=NEW.account_id) THEN RAISE(ABORT,'DAILY_LIMIT') END;
 SELECT CASE WHEN (SELECT COUNT(*) FROM reservations WHERE account_id=NEW.account_id AND month=NEW.month)>=(SELECT monthly_limit FROM accounts WHERE id=NEW.account_id) THEN RAISE(ABORT,'MONTHLY_LIMIT') END;
 SELECT CASE WHEN (SELECT COUNT(*) FROM reservations WHERE account_id=NEW.account_id AND minute=NEW.minute)>=(SELECT minute_limit FROM accounts WHERE id=NEW.account_id) THEN RAISE(ABORT,'RATE_LIMIT') END;
 SELECT CASE WHEN (SELECT credit_balance FROM accounts WHERE id=NEW.account_id)<1 THEN RAISE(ABORT,'INSUFFICIENT_CREDITS') END;
 UPDATE accounts SET credit_balance=credit_balance-1 WHERE id=NEW.account_id;
END;
CREATE TRIGGER settle_reservation AFTER UPDATE OF state ON reservations WHEN OLD.state='reserved' AND NEW.state='failed'
BEGIN UPDATE accounts SET credit_balance=credit_balance+1 WHERE id=NEW.account_id; END;
