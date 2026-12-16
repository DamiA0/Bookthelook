import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { adminApi } from '../../lib/api';
import SignInSwitch from '../../components/SignInSwitch';

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Already signed in? Go straight to the dashboard.
  useEffect(() => { adminApi.me().then((r) => r.admin && navigate('/admin', { replace: true })).catch(() => {}); }, [navigate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await adminApi.login(email, password);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setPassword('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wrap section narrow auth">
      <form className="card" onSubmit={submit}>
        <SignInSwitch />
        <h1>Studio sign-in</h1>
        <p className="muted">For the studio owner and staff, to manage bookings and availability.</p>
        <label className="field"><span>Email</span><input id="admin-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label className="field"><span>Password</span><input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error && <p className="err" role="alert">{error}</p>}
        <button className="btn block" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}
