import { date, lastFour, money } from '../format.js';

export default function TransactionTable({ transactions }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Details</th>
            <th className="wide-only">Account</th>
            <th className="number">Amount</th>
            <th className="number wide-only">Balance</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t) => (
            <tr key={t.id}>
              <td className="nowrap">{date(t.created_at)}</td>
              <td>
                {t.description}
                <small>{[t.note, t.reference].filter(Boolean).join(' · ')}</small>
              </td>
              <td className="nowrap wide-only">
                {t.account_type}
                <small>{lastFour(t.account_number)}</small>
              </td>
              <td className={`number nowrap ${t.amount > 0 ? 'credit' : ''}`}>
                {t.amount > 0 ? '+' : ''}
                {money(t.amount)}
              </td>
              <td className="number nowrap wide-only">{money(t.balance_after)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
