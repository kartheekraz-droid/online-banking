import { useState } from 'react';
import { api } from '../api.js';
import { AccountSelect, AmountInput, Receipt, Review } from '../components/fields.jsx';
import { lastFour, money } from '../format.js';
import { useData } from '../useData.js';

const empty = { fromId: '', billerId: '', customerRef: '', amount: '' };

export default function Bills() {
  const { data: accountData, error: accountError, reload } = useData('/accounts');
  const { data: billerData, error: billerError } = useData('/billers');
  const [form, setForm] = useState(empty);
  const [reviewing, setReviewing] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadError = accountError || billerError;
  if (loadError) return <p className="message error" role="alert">{loadError}</p>;
  if (!accountData || !billerData) return <p className="loading">Loading…</p>;

  const { accounts } = accountData;
  const { billers } = billerData;
  const set = (field) => (value) => setForm({ ...form, [field]: value });
  const from = accounts.find((a) => a.id === Number(form.fromId)) ?? accounts[0];
  const biller = billers.find((b) => b.id === form.billerId) ?? billers[0];

  function review(e) {
    e.preventDefault();
    if (Math.round(Number(form.amount) * 100) > from.balance) {
      setError('Not enough balance in this account.');
      return;
    }
    setError('');
    setReviewing(true);
  }

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      const result = await api('/bills', {
        fromAccountId: from.id,
        billerId: biller.id,
        customerRef: form.customerRef,
        amount: form.amount,
      });
      setReceipt({ ...result, name: biller.name });
      setReviewing(false);
      setForm(empty);
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  let content;
  if (receipt) {
    content = (
      <Receipt
        title={`${money(receipt.amount)} paid to ${receipt.name}`}
        reference={receipt.reference}
        againLabel="Pay another bill"
        onAgain={() => setReceipt(null)}
      />
    );
  } else if (reviewing) {
    content = (
      <Review
        rows={[
          ['From', `${from.type} ${lastFour(from.number)}`],
          ['Biller', `${biller.name} (${biller.category})`],
          [biller.refLabel, form.customerRef],
          ['Amount', money(Number(form.amount) * 100)],
        ]}
        error={error}
        busy={busy}
        onConfirm={confirm}
        onBack={() => {
          setReviewing(false);
          setError('');
        }}
      />
    );
  } else {
    content = (
      <form className="panel form-panel" onSubmit={review}>
        <label>
          Bill type
          <select value={biller.id} onChange={(e) => setForm({ ...form, billerId: e.target.value, customerRef: '' })}>
            {billers.map((b) => (
              <option key={b.id} value={b.id}>{b.category} ({b.name})</option>
            ))}
          </select>
        </label>
        <label>
          {biller.refLabel}
          <input
            pattern="[A-Za-z0-9\-]{4,20}"
            title="4 to 20 letters or digits"
            value={form.customerRef}
            onChange={(e) => set('customerRef')(e.target.value.trim())}
            required
          />
        </label>
        <AccountSelect label="Pay from" accounts={accounts} value={from.id} onChange={set('fromId')} />
        <AmountInput value={form.amount} onChange={set('amount')} />
        {error && <p className="message error" role="alert">{error}</p>}
        <button>Continue</button>
      </form>
    );
  }

  return (
    <>
      <h1>Pay bills</h1>
      {content}
    </>
  );
}
