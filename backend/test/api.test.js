import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createApp } from '../app.js';
import { openDatabase } from '../db.js';

let server, base;
before(async () => {
  server = createApp(openDatabase(':memory:')).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}/api`;
});
after(() => server.close());

function client() {
  let cookie = '';
  return async (path, body) => {
    const res = await fetch(base + path, {
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', cookie },
      body: body && JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    return { status: res.status, ...(await res.json()) };
  };
}
async function signIn(email) {
  const call = client();
  assert.equal((await call('/login', { email, password: 'demo1234' })).status, 200);
  return call;
}

test('requires sign in and rejects bad passwords', async () => {
  const call = client();
  assert.equal((await call('/accounts')).status, 401);
  assert.equal((await call('/login', { email: 'demo@bank.test', password: 'wrong' })).status, 401);
});

test('transfer moves the exact amount between customers', async () => {
  const demo = await signIn('demo@bank.test');
  const priya = await signIn('priya@bank.test');
  const from = (await demo('/accounts')).accounts[0];
  const to = (await priya('/accounts')).accounts[0];
  const r = await demo('/transfers', { fromAccountId: from.id, toAccountNumber: to.number, amount: '100.10' });
  assert.equal(r.status, 201);
  assert.equal((await demo('/accounts')).accounts[0].balance, from.balance - 10010);
  assert.equal((await priya('/accounts')).accounts[0].balance, to.balance + 10010);
  assert.equal((await priya('/transactions')).transactions[0].reference, r.reference);
});

test('rejected payments leave balances unchanged', async () => {
  const demo = await signIn('demo@bank.test');
  const priya = await signIn('priya@bank.test');
  const { accounts } = await demo('/accounts');
  const theirs = (await priya('/accounts')).accounts[0];
  const [savings, current] = accounts;
  const send = (o) => demo('/transfers', { fromAccountId: current.id, toAccountNumber: savings.number, amount: '1', ...o });
  for (const amount of ['0', '-5', '1.999', 'abc', '', '100000.01', '99999']) {
    assert.equal((await send({ amount })).status, 400, `amount ${amount}`);
  }
  assert.equal((await send({ toAccountNumber: current.number })).status, 400);
  assert.equal((await send({ toAccountNumber: '000' })).status, 404);
  assert.equal((await send({ fromAccountId: theirs.id })).status, 404);
  assert.deepEqual((await demo('/accounts')).accounts, accounts);
});

test('bill payment debits the account', async () => {
  const demo = await signIn('demo@bank.test');
  const { accounts } = await demo('/accounts');
  const bill = { fromAccountId: accounts[1].id, billerId: 'power', customerRef: '12345678', amount: '250' };
  assert.equal((await demo('/bills', { ...bill, customerRef: '1' })).status, 400);
  assert.equal((await demo('/bills', bill)).status, 201);
  assert.equal((await demo('/accounts')).accounts[1].balance, accounts[1].balance - 25000);
});

test('register opens accounts, and sign out ends the session', async () => {
  const call = client();
  const details = { name: 'New User', email: 'new@bank.test', password: 'longenough' };
  assert.equal((await call('/register', details)).status, 201);
  assert.equal((await call('/accounts')).accounts.length, 2);
  assert.equal((await client()('/register', details)).status, 409);
  await call('/logout', {});
  assert.equal((await call('/accounts')).status, 401);
});
