import { DatabaseSync } from 'node:sqlite';
import { StoreCore } from './store-core.js';

export class Store extends StoreCore {
  constructor(path, options = {}) {
    const db = new DatabaseSync(path);
    db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL)');
    db.exec('CREATE TABLE IF NOT EXISTS chat_media (id TEXT PRIMARY KEY, value TEXT NOT NULL, created INTEGER NOT NULL)');
    db.exec('CREATE TABLE IF NOT EXISTS payment_proofs (id TEXT PRIMARY KEY, image TEXT NOT NULL, created INTEGER NOT NULL)');
    super({
      load: () => db.prepare('SELECT value FROM state WHERE id=1').get()?.value,
      save: value => db.prepare('INSERT INTO state VALUES(1,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value').run(value),
      loadPaymentProof: id => id ? db.prepare('SELECT image FROM payment_proofs WHERE id=? AND created>?').get(id, Date.now()-180*86400000)?.image : undefined,
      savePaymentProof: (id, image) => {
        const now = Date.now();
        db.prepare('DELETE FROM payment_proofs WHERE created <= ?').run(now - 180*86400000);
        db.prepare('INSERT INTO payment_proofs VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET created=excluded.created').run(id, image, now);
      },
      loadMedia: id => { const row = db.prepare('SELECT value FROM chat_media WHERE id=? AND created>?').get(id, Date.now()-86400000); return row ? JSON.parse(row.value) : null; },
      saveMedia: (id, value) => {
        db.prepare('DELETE FROM chat_media WHERE created<?').run(Date.now()-86400000);
        db.prepare('INSERT INTO chat_media VALUES(?,?,?)').run(id, value, Date.now());
        db.exec('DELETE FROM chat_media WHERE id NOT IN (SELECT id FROM chat_media ORDER BY created DESC LIMIT 200)');
      }
    }, options);
    this.db = db;
  }
}
