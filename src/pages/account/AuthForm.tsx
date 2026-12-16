import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ApiFail, accountApi } from '../../lib/api';
import { safeNext, useAccount } from '../../lib/account';

// Sign in and create account share one form; `mode` decides which fields show.
export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const { customer, setCustomer } = useAccount();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  // Already signed in: go straight on.
  useEffect(() => { if (customer) navigate(next, { replace: true }); }, [customer, navigate, next]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const c = mode === 'signup' ? await accountApi.signup(f) : await accountApi.login(f.email, f.password);
      setCustomer(c); // the effect above then continues to `next`
    } catch (err) {
      const a = err instanceof ApiFail ? err : new ApiFail(0, {});
      setError({ msg: a.message, field: a.field });
      setBusy(false);
    }
  }

  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const err = (k: string) => (error?.field === k ? <p className="err" role="alert">{error.msg}</p> : null);
  const other = `${mode === 'login' ? '/account/signup' : '/account/login'}${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`;
  const fromBooking = next.startsWith('/book');

  return (
    <div className="wrap section narrow auth">
      <div className="card">
        <h1>{mode === 'login' ? 'Sign in' : 'Create your account'}</h1>
        <p className="muted">
          {fromBooking ? 'Your booking choices are saved. ' : ''}
          {mode === 'login' ? 'Sign in to book, and to see or cancel your bookings.' : 'It takes a minute. You need an account to book, so you can see and cancel your bookings any time.'}
        </p>
        <form onSubmit={submit} noValidate>
          {mode === 'signup' && (
            <>
              <label className="field"><span>Full name</span><input id="name" autoComplete="name" value={f.name} onChange={set('name')} required />{err('name')}</label>
              <label className="field"><span>Mobile number <small className="muted">for appointment texts</small></span><input id="phone" type="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} required />{err('phone')}</label>
            </>
          )}
          <label className="field"><span>Email</span><input id="email" type="email" autoComplete="email" value={f.email} onChange={set('email')} required />{err('email')}</label>
          <label className="field">
            <span>Password {mode === 'signup' && <small className="muted">at least 10 characters</small>}</span>
            <span className="pw">
              <input id="password" type={show ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={f.password} onChange={set('password')} required />
              <button type="button" className="link" onClick={() => setShow((s) => !s)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
            </span>
            {err('password')}
          </label>
          {error && !error.field && <p className="err" role="alert">{error.msg}</p>}
          <button className="btn block gold" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
        <p className="small center">
          {mode === 'login' ? 'New here? ' : 'Already have an account? '}
          <Link to={other}>{mode === 'login' ? 'Create an account' : 'Sign in'}</Link>
        </p>
        {mode === 'login' && <p className="small center muted">Studio owner? <Link to="/admin/login">Sign in to the dashboard</Link></p>}
      </div>
    </div>
  );
}
