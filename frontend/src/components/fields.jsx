import { lastFour, money } from '../format.js';

export function AccountSelect({ label, accounts, value, onChange }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} required>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.type} {lastFour(a.number)} ({money(a.balance)})
          </option>
        ))}
      </select>
    </label>
  );
}

export function AmountInput({ value, onChange }) {
  return (
    <label>
      Amount (₹)
      <input
        inputMode="decimal"
        pattern="\d{1,8}(\.\d{1,2})?"
        title="Numbers only, for example 1250.50"
        placeholder="0.00"
        value={value}
        onChange={(e) => onChange(e.target.value.trim())}
        required
      />
    </label>
  );
}

// Shown before any payment is sent, so the user can check the details.
export function Review({ rows, error, busy, onBack, onConfirm }) {
  return (
    <section className="panel form-panel">
      <h2>Check the details</h2>
      <dl className="summary">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {error && <p className="message error" role="alert">{error}</p>}
      <div className="actions">
        <button onClick={onConfirm} disabled={busy} autoFocus>{busy ? 'Sending…' : 'Confirm and pay'}</button>
        <button className="secondary" onClick={onBack} disabled={busy}>Edit</button>
      </div>
    </section>
  );
}

export function Receipt({ title, reference, onAgain, againLabel }) {
  return (
    <section className="panel form-panel" role="status">
      <h2>{title}</h2>
      <p>Reference: <strong>{reference}</strong></p>
      <div className="actions">
        <button onClick={onAgain}>{againLabel}</button>
      </div>
    </section>
  );
}
