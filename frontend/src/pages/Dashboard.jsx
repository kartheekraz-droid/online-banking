import { Link } from 'react-router-dom';
import TransactionTable from '../components/TransactionTable.jsx';
import { groupDigits, money } from '../format.js';
import { useData } from '../useData.js';

export default function Dashboard({ user }) {
  const { data: accountData, error: accountError } = useData('/accounts');
  const { data: recent, error: recentError } = useData('/transactions?limit=5');
  const error = accountError || recentError;

  if (error) return <p className="message error" role="alert">{error}</p>;
  if (!accountData || !recent) return <p className="loading">Loading…</p>;

  const { accounts } = accountData;
  const total = accounts.reduce((sum, a) => sum + a.balance, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hello, {user.name.split(' ')[0]}</h1>
          <p className="muted">Total balance {money(total)}</p>
        </div>
        <div className="actions">
          <Link className="button" to="/transfer">Transfer money</Link>
          <Link className="button secondary" to="/bills">Pay a bill</Link>
        </div>
      </div>

      <div className="accounts">
        {accounts.map((a) => (
          <section className="panel" key={a.id}>
            <h2>{a.type} account</h2>
            <p className="balance">{money(a.balance)}</p>
            <p className="muted">{groupDigits(a.number)}</p>
          </section>
        ))}
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2>Recent transactions</h2>
          <Link to="/transactions">View all</Link>
        </div>
        <TransactionTable transactions={recent.transactions} />
      </section>
    </>
  );
}
