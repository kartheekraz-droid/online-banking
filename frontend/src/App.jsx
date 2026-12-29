import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api } from './api.js';
import Layout from './components/Layout.jsx';
import Bills from './pages/Bills.jsx';
import Dashboard from './pages/Dashboard.jsx';
import SignIn from './pages/SignIn.jsx';
import Transactions from './pages/Transactions.jsx';
import Transfer from './pages/Transfer.jsx';

export default function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => {
    const signedOut = () => setUser(null);
    window.addEventListener('signed-out', signedOut);
    api('/me').then((r) => setUser(r.user), signedOut);
    return () => window.removeEventListener('signed-out', signedOut);
  }, []);

  if (user === undefined) return <p className="loading">Loading…</p>;

  if (!user) {
    return (
      <Routes>
        <Route path="/register" element={<SignIn key="register" register onSignIn={setUser} />} />
        <Route path="*" element={<SignIn key="login" onSignIn={setUser} />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route element={<Layout user={user} onSignOut={() => setUser(null)} />}>
        <Route index element={<Dashboard user={user} />} />
        <Route path="transfer" element={<Transfer />} />
        <Route path="bills" element={<Bills />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
