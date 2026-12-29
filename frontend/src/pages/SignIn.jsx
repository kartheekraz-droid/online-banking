import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';

export default function SignIn({ register = false, onSignIn }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { user } = await api(register ? '/register' : '/login', form);
      if (register) navigate('/', { replace: true });
      onSignIn(user);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="sign-in">
      <p className="brand">Graystone Bank</p>
      <form className="panel" onSubmit={submit}>
        <h1>{register ? 'Open an account' : 'Sign in'}</h1>
        {register && (
          <label>
            Full name
            <input value={form.name} onChange={set('name')} autoComplete="name" maxLength={60} required />
          </label>
        )}
        <label>
          Email
          <input type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            type="password"
            value={form.password}
            onChange={set('password')}
            autoComplete={register ? 'new-password' : 'current-password'}
            minLength={register ? 8 : undefined}
            required
          />
          {register && <small>At least 8 characters. Don’t reuse a real banking password.</small>}
        </label>
        {error && <p className="message error" role="alert">{error}</p>}
        <button disabled={busy}>{register ? 'Open account' : 'Sign in'}</button>
        <p className="muted">
          {register ? 'Already a customer? ' : 'New here? '}
          <Link to={register ? '/' : '/register'}>{register ? 'Sign in' : 'Open an account'}</Link>
        </p>
      </form>
      {!register && (
        <p className="muted demo">
          Demo login: <strong>demo@bank.test</strong> with password <strong>demo1234</strong>
        </p>
      )}
    </main>
  );
}
