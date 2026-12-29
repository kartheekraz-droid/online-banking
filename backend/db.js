import { DatabaseSync } from 'node:sqlite';
import { randomInt, randomBytes } from 'node:crypto';
import { hashPassword } from './auth.js';

// All money is stored as whole paise (1 rupee = 100 paise) to avoid
// floating point rounding errors.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    type TEXT NOT NULL,
    number TEXT NOT NULL UNIQUE,
    balance INTEGER NOT NULL DEFAULT 0 CHECK (balance >= 0)
  );
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY,
    account_id INTEGER NOT NULL REFERENCES accounts(id),
    kind TEXT NOT NULL CHECK (kind IN ('deposit', 'transfer', 'bill')),
    amount INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    description TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    reference TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(account_id);
`;

export function openDatabase(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(SCHEMA);
  if (db.prepare('SELECT COUNT(*) AS n FROM users').get().n === 0) {
    inTransaction(db, () => seed(db));
  }
  return db;
}

// Either every change inside fn is saved, or none of them are.
export function inTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export const newReference = () => 'TXN' + randomBytes(5).toString('hex').toUpperCase();

// Changes a balance and records the matching statement line.
// A positive amount is money in, a negative amount is money out.
export function postEntry(db, { accountId, kind, amount, description, note = '', reference, date = new Date() }) {
  const { balance } = db
    .prepare('UPDATE accounts SET balance = balance + ? WHERE id = ? RETURNING balance')
    .get(amount, accountId);
  db.prepare(
    `INSERT INTO transactions (account_id, kind, amount, balance_after, description, note, reference, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(accountId, kind, amount, balance, description, note, reference ?? newReference(), date.toISOString());
}

// Every new customer gets a savings and a current account with play money.
export function createCustomer(db, { name, email, password }, openedOn = new Date()) {
  const userId = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(name, email, hashPassword(password)).lastInsertRowid;

  const open = (type, amount) => {
    const accountId = db
      .prepare('INSERT INTO accounts (user_id, type, number) VALUES (?, ?, ?)')
      .run(userId, type, newAccountNumber(db)).lastInsertRowid;
    postEntry(db, { accountId, kind: 'deposit', amount, description: 'Opening balance', date: openedOn });
    return accountId;
  };
  return { userId, savingsId: open('Savings', 50_000_00), currentId: open('Current', 10_000_00) };
}

function newAccountNumber(db) {
  const exists = db.prepare('SELECT 1 FROM accounts WHERE number = ?');
  let number;
  do number = '50' + String(randomInt(1e10)).padStart(10, '0');
  while (exists.get(number));
  return number;
}

function seed(db) {
  const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
  const demo = createCustomer(db, { name: 'Demo User', email: 'demo@bank.test', password: 'demo1234' }, daysAgo(45));
  createCustomer(db, { name: 'Priya Sharma', email: 'priya@bank.test', password: 'demo1234' }, daysAgo(45));

  const entries = [
    [demo.savingsId, 'deposit', 42_000_00, 'Salary credit', 30],
    [demo.currentId, 'bill', -1_249_00, 'City Power (Electricity)', 24],
    [demo.savingsId, 'bill', -799_00, 'FiberNet (Broadband)', 18],
    [demo.currentId, 'bill', -399_00, 'Connect Telecom (Mobile)', 9],
    [demo.savingsId, 'deposit', 1_250_00, 'Interest credit', 3],
  ];
  for (const [accountId, kind, amount, description, days] of entries) {
    postEntry(db, { accountId, kind, amount, description, date: daysAgo(days) });
  }
}
