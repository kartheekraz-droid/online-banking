import { useState } from 'react';
import TransactionTable from '../components/TransactionTable.jsx';
import { useData } from '../useData.js';

export default function Transactions() {
  const { data, error } = useData('/transactions');
  const [kind, setKind] = useState('');
  const [account, setAccount] = useState('');
  const [search, setSearch] = useState('');

  if (error) return <p className="message error" role="alert">{error}</p>;
  if (!data) return <p className="loading">Loading…</p>;

  const accountTypes = [...new Set(data.transactions.map((t) => t.account_type))].sort();
  const query = search.trim().toLowerCase();
  const shown = data.transactions.filter(
    (t) =>
      (!kind || t.kind === kind) &&
      (!account || t.account_type === account) &&
      `${t.description} ${t.note} ${t.reference}`.toLowerCase().includes(query),
  );

  return (
    <>
      <h1>Transactions</h1>
      <section className="panel">
        <div className="filters">
          <label>
            Search
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or reference" />
          </label>
          <label>
            Type
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="">All types</option>
              <option value="transfer">Transfers</option>
              <option value="bill">Bills</option>
              <option value="deposit">Deposits</option>
            </select>
          </label>
          <label>
            Account
            <select value={account} onChange={(e) => setAccount(e.target.value)}>
              <option value="">All accounts</option>
              {accountTypes.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
        </div>
        {shown.length ? (
          <TransactionTable transactions={shown} />
        ) : (
          <p className="muted">No transactions match these filters.</p>
        )}
      </section>
    </>
  );
}
