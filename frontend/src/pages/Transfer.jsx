import { useState } from 'react';
import { api } from '../api.js';
import { AccountSelect, AmountInput, Receipt, Review } from '../components/fields.jsx';
import { groupDigits, lastFour, money } from '../format.js';
import { useData } from '../useData.js';

const empty = { fromId: '', toId: '', number: '', amount: '', note: '' };

export default function Transfer() {
  const { data, error: loadError, reload } = useData('/accounts');
  const [mode, setMode] = useState('other');
  const [form, setForm] = useState(empty);
  const [recipient, setRecipient] = useState(null); // set while reviewing
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (loadError) return <p className="message error" role="alert">{loadError}</p>;
  if (!data) return <p className="loading">Loading…</p>;

  const { accounts } = data;
  const set = (field) => (value) => setForm({ ...form, [field]: value });
  const from = accounts.find((a) => a.id === Number(form.fromId)) ?? accounts[0];
  const others = accounts.filter((a) => a.id !== from.id);
  const ownTarget = others.find((a) => a.id === Number(form.toId)) ?? others[0];

  async function run(action) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function review(e) {
    e.preventDefault();
    run(async () => {
      if (Math.round(Number(form.amount) * 100) > from.balance) {
        throw new Error('Not enough balance in this account.');
      }
      if (mode === 'own') {
        setRecipient({ name: `My ${ownTarget.type} account`, number: ownTarget.number });
      } else {
        const number = form.number.replace(/\s/g, '');
        if (number === from.number) throw new Error('Choose two different accounts.');
        setRecipient((await api(`/recipients/${encodeURIComponent(number)}`)).recipient);
      }
    });
  }

  const confirm = () =>
    run(async () => {
      const result = await api('/transfers', {
        fromAccountId: from.id,
        toAccountNumber: recipient.number,
        amount: form.amount,
        note: form.note,
      });
      setReceipt({ ...result, name: recipient.name });
      setRecipient(null);
      setForm(empty);
      reload();
    });

  let content;
  if (receipt) {
    content = (
      <Receipt
        title={`${money(receipt.amount)} sent to ${receipt.name}`}
        reference={receipt.reference}
        againLabel="Make another transfer"
        onAgain={() => setReceipt(null)}
      />
    );
  } else if (recipient) {
    content = (
      <Review
        rows={[
          ['From', `${from.type} ${lastFour(from.number)}`],
          ['To', recipient.name],
          ['Account number', groupDigits(recipient.number)],
          ['Amount', money(Number(form.amount) * 100)],
          ...(form.note ? [['Note', form.note]] : []),
        ]}
        error={error}
        busy={busy}
        onConfirm={confirm}
        onBack={() => {
          setRecipient(null);
          setError('');
        }}
      />
    );
  } else {
    content = (
      <form className="panel form-panel" onSubmit={review}>
        <fieldset className="choice">
          <legend>Send to</legend>
          <label>
            <input type="radio" name="mode" checked={mode === 'other'} onChange={() => setMode('other')} />
            Another customer
          </label>
          <label>
            <input type="radio" name="mode" checked={mode === 'own'} onChange={() => setMode('own')} />
            My other account
          </label>
        </fieldset>
        <AccountSelect label="From" accounts={accounts} value={from.id} onChange={set('fromId')} />
        {mode === 'own' ? (
          <AccountSelect label="To" accounts={others} value={ownTarget.id} onChange={set('toId')} />
        ) : (
          <label>
            Recipient’s account number
            <input
              inputMode="numeric"
              pattern="[\d ]{12,16}"
              title="12-digit account number"
              value={form.number}
              onChange={(e) => set('number')(e.target.value)}
              required
            />
          </label>
        )}
        <AmountInput value={form.amount} onChange={set('amount')} />
        <label>
          Note (optional)
          <input value={form.note} onChange={(e) => set('note')(e.target.value)} maxLength={80} />
        </label>
        {error && <p className="message error" role="alert">{error}</p>}
        <button disabled={busy}>Continue</button>
      </form>
    );
  }

  return (
    <>
      <h1>Transfer money</h1>
      {content}
    </>
  );
}
