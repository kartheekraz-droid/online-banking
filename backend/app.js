import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { endSession, requireUser, startSession, verifyPassword } from './auth.js';
import { billers } from './billers.js';
import { createCustomer, inTransaction, newReference, postEntry } from './db.js';

const MAX_AMOUNT = 1_00_000_00; // Rs 1,00,000 per payment, in paise

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const text = (value) => (typeof value === 'string' ? value.trim() : '');

// "1250.50" -> 125050
function parseAmount(value) {
  const match = text(value).match(/^(\d{1,8})(?:\.(\d{1,2}))?$/);
  if (!match) throw new ApiError(400, 'Enter a valid amount, for example 1250.50.');
  const paise = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  if (paise <= 0) throw new ApiError(400, 'Amount must be more than zero.');
  if (paise > MAX_AMOUNT) throw new ApiError(400, 'The limit is ₹1,00,000 per payment.');
  return paise;
}

export function createApp(db) {
  const app = express();
  app.use(express.json({ limit: '20kb' }));
  const auth = requireUser(db);

  const ownAccount = (userId, accountId) => {
    const account = db
      .prepare('SELECT * FROM accounts WHERE id = ? AND user_id = ?')
      .get(Number(accountId) || 0, userId);
    if (!account) throw new ApiError(404, 'Choose one of your accounts to pay from.');
    return account;
  };

  const findRecipient = (number) => {
    const account = db
      .prepare(
        `SELECT a.id, a.number, a.type, a.user_id, u.name FROM accounts a
         JOIN users u ON u.id = a.user_id WHERE a.number = ?`,
      )
      .get(text(number));
    if (!account) throw new ApiError(404, 'No account found with that number.');
    return account;
  };

  const checkFunds = (account, amount) => {
    if (account.balance < amount) throw new ApiError(400, 'Not enough balance in this account.');
  };

  // ---- Sign in ----
  app.post('/api/register', (req, res) => {
    const name = text(req.body?.name);
    const email = text(req.body?.email).toLowerCase();
    const password = req.body?.password;
    if (!name || name.length > 60) throw new ApiError(400, 'Enter your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, 'Enter a valid email address.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 200) {
      throw new ApiError(400, 'Password must be at least 8 characters.');
    }
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      throw new ApiError(409, 'An account with that email already exists.');
    }
    const { userId } = inTransaction(db, () => createCustomer(db, { name, email, password }));
    startSession(db, res, userId);
    res.status(201).json({ user: { id: Number(userId), name, email } });
  });

  app.post('/api/login', (req, res) => {
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(text(req.body?.email).toLowerCase());
    const password = req.body?.password;
    if (!user || typeof password !== 'string' || !verifyPassword(password, user.password_hash)) {
      throw new ApiError(401, 'Email or password is incorrect.');
    }
    startSession(db, res, user.id);
    res.json({ user: { id: user.id, name: user.name, email: user.email } });
  });

  app.post('/api/logout', (req, res) => {
    endSession(db, req, res);
    res.json({ ok: true });
  });

  app.get('/api/me', auth, (req, res) => res.json({ user: req.user }));

  // ---- Accounts ----
  app.get('/api/accounts', auth, (req, res) => {
    const accounts = db
      .prepare('SELECT id, type, number, balance FROM accounts WHERE user_id = ? ORDER BY id')
      .all(req.user.id);
    res.json({ accounts });
  });

  app.get('/api/transactions', auth, (req, res) => {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 200, 1), 200);
    const transactions = db
      .prepare(
        `SELECT t.*, a.type AS account_type, a.number AS account_number
         FROM transactions t JOIN accounts a ON a.id = t.account_id
         WHERE a.user_id = ? ORDER BY t.created_at DESC, t.id DESC LIMIT ?`,
      )
      .all(req.user.id, limit);
    res.json({ transactions });
  });

  // ---- Transfers ----
  app.get('/api/recipients/:number', auth, (req, res) => {
    const { name, number } = findRecipient(req.params.number);
    res.json({ recipient: { name, number } });
  });

  app.post('/api/transfers', auth, (req, res) => {
    const amount = parseAmount(req.body?.amount);
    const note = text(req.body?.note).slice(0, 80);
    const reference = newReference();

    inTransaction(db, () => {
      const from = ownAccount(req.user.id, req.body?.fromAccountId);
      const to = findRecipient(req.body?.toAccountNumber);
      if (from.id === to.id) throw new ApiError(400, 'Choose two different accounts.');
      checkFunds(from, amount);

      const internal = to.user_id === req.user.id;
      postEntry(db, {
        accountId: from.id, kind: 'transfer', amount: -amount, note, reference,
        description: internal ? `To my ${to.type} account` : `To ${to.name}`,
      });
      postEntry(db, {
        accountId: to.id, kind: 'transfer', amount, note, reference,
        description: internal ? `From my ${from.type} account` : `From ${req.user.name}`,
      });
    });
    res.status(201).json({ reference, amount });
  });

  // ---- Bills ----
  app.get('/api/billers', auth, (req, res) => res.json({ billers }));

  app.post('/api/bills', auth, (req, res) => {
    const amount = parseAmount(req.body?.amount);
    const biller = billers.find((b) => b.id === req.body?.billerId);
    if (!biller) throw new ApiError(400, 'Choose a biller.');
    const customerRef = text(req.body?.customerRef);
    if (!/^[A-Za-z0-9-]{4,20}$/.test(customerRef)) {
      throw new ApiError(400, `${biller.refLabel} must be 4 to 20 letters or digits.`);
    }
    const reference = newReference();

    inTransaction(db, () => {
      const from = ownAccount(req.user.id, req.body?.fromAccountId);
      checkFunds(from, amount);
      postEntry(db, {
        accountId: from.id, kind: 'bill', amount: -amount, reference,
        description: `${biller.name} (${biller.category})`,
        note: `${biller.refLabel}: ${customerRef}`,
      });
    });
    res.status(201).json({ reference, amount });
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  // After "npm run build", the API also serves the finished website.
  const dist = fileURLToPath(new URL('../frontend/dist', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist }));
  }

  app.use((err, req, res, next) => {
    const status = err.status ?? 500;
    if (status >= 500) console.error(err);
    const message = err instanceof ApiError ? err.message : status < 500 ? 'Invalid request.' : 'Something went wrong. Please try again.';
    res.status(status).json({ error: message });
  });

  return app;
}
