const { DatabaseSync } = require('node:sqlite')
const { seed } = require('./catalog')

function openDatabase(file, samples) {
  const db = new DatabaseSync(file)
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=3000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE, password TEXT,
      sample INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, user INTEGER REFERENCES users, expires INTEGER
    );
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY, seller INTEGER REFERENCES users, name TEXT, city TEXT,
      category INTEGER, price INTEGER, description TEXT, custom INTEGER, photo TEXT,
      active INTEGER DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS chats (
      id INTEGER PRIMARY KEY, buyer INTEGER REFERENCES users, product INTEGER REFERENCES products,
      UNIQUE (buyer, product)
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY, chat INTEGER REFERENCES chats, sender INTEGER REFERENCES users,
      text TEXT, amount INTEGER, status TEXT, sent INTEGER, seen INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS chat_messages ON messages(chat, id);
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY, buyer INTEGER REFERENCES users, total INTEGER, created INTEGER,
      address TEXT, phone TEXT, status TEXT, note TEXT, mode TEXT
    );
    CREATE TABLE IF NOT EXISTS items (
      id INTEGER PRIMARY KEY, order_id INTEGER REFERENCES orders, product INTEGER REFERENCES products,
      quantity INTEGER, price INTEGER, offer INTEGER UNIQUE REFERENCES messages, state TEXT DEFAULT 'new'
    );
    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY, order_id INTEGER REFERENCES orders, time INTEGER,
      amount INTEGER, create_time INTEGER, perform_time INTEGER DEFAULT 0, cancel_time INTEGER DEFAULT 0,
      state INTEGER, reason INTEGER
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_payment ON payments(order_id) WHERE state>0;
  `)
  function tx(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      db.exec('COMMIT')
      return result
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  if (samples) tx(() => seed(db))
  return {
    get: (sql, ...values) => db.prepare(sql).get(...values),
    all: (sql, ...values) => db.prepare(sql).all(...values),
    run: (sql, ...values) => db.prepare(sql).run(...values),
    close: () => db.close(),
    tx
  }
}

module.exports = { openDatabase }
