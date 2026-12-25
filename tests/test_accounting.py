import sqlite3
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from concurrent.futures import ThreadPoolExecutor

MIGRATIONS=Path(__file__).resolve().parents[1]/'apps/api/migrations'

class AccountingTest(unittest.TestCase):
    def test_concurrent_quota_and_refund(self):
        with TemporaryDirectory() as temp:
            path=Path(temp)/'test.db'
            with sqlite3.connect(path) as db:
                for migration in sorted(MIGRATIONS.glob('*.sql')):
                    db.executescript(migration.read_text())
                db.execute("INSERT INTO accounts VALUES ('account',2,2,2,5)")
            def reserve(index):
                try:
                    with sqlite3.connect(path,timeout=10) as db:
                        db.execute('INSERT INTO reservations(id,account_id,tool_id,day,month,minute,state,created_at) VALUES (?,?,?,?,?,?,?,?)',(str(index),'account','tool','2026-12-21','2026-12','2026-12-21T00:00','reserved',0))
                    return True
                except sqlite3.IntegrityError:
                    return False
            with ThreadPoolExecutor(max_workers=8) as executor:
                self.assertEqual(sum(executor.map(reserve,range(12))),2)
            with sqlite3.connect(path) as db:
                self.assertEqual(db.execute('SELECT credit_balance FROM accounts').fetchone()[0],3)
                db.execute("UPDATE reservations SET state='failed' WHERE id=(SELECT id FROM reservations LIMIT 1)")
                self.assertEqual(db.execute('SELECT credit_balance FROM accounts').fetchone()[0],4)
                db.execute("UPDATE reservations SET state='failed' WHERE state='failed'")
                self.assertEqual(db.execute('SELECT credit_balance FROM accounts').fetchone()[0],4)

if __name__=='__main__':
    unittest.main()
