import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { api } from '../api.js';

const links = [
  ['/', 'Overview'],
  ['/transfer', 'Transfer'],
  ['/bills', 'Pay bills'],
  ['/transactions', 'Transactions'],
];

export default function Layout({ user, onSignOut }) {
  const [error, setError] = useState('');

  async function signOut() {
    try {
      await api('/logout', {});
      onSignOut();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">Graystone Bank</span>
          <nav aria-label="Main">
            {links.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'}>
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="account-menu">
            <span className="user-name">{user.name}</span>
            <button className="link-button" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="page">
        {error && <p className="message error" role="alert">{error}</p>}
        <Outlet />
      </main>
      <footer className="footer">This is a simulation. No real money is moved.</footer>
    </>
  );
}
