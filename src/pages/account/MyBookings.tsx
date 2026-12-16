import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { CustomerBooking } from '../../../shared/types';
import { fmtPrice, fmtTime, nowIn } from '../../../shared/time';
import { accountApi } from '../../lib/api';
import { useAccount } from '../../lib/account';

const longDate = (d: string) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const LABEL = (b: CustomerBooking, past: boolean) =>
  b.status === 'pending' ? 'Pending review'
    : b.status === 'confirmed' ? (past ? 'Completed' : 'Confirmed')
    : b.status === 'declined' ? 'Declined'
    : b.cancelledBy === 'customer' ? 'Cancelled by you' : 'Cancelled by the studio';

export default function MyBookings() {
  const navigate = useNavigate();
  const { customer, setCustomer } = useAccount();
  const [list, setList] = useState<CustomerBooking[] | null>(null);
  const [error, setError] = useState('');
  const [cancelling, setCancelling] = useState<CustomerBooking | null>(null);

  useEffect(() => {
    if (customer === null) navigate('/account/login?next=/account', { replace: true });
    if (customer) accountApi.bookings().then(setList).catch((e) => setError(e.message));
  }, [customer, navigate]);

  async function signOut() {
    await accountApi.logout().catch(() => {});
    setCustomer(null);
    navigate('/');
  }

  if (!customer || !list) return <div className="wrap section"><p className="muted">{error || 'Loading…'}</p></div>;

  const today = nowIn('Europe/London').date;
  const active = (b: CustomerBooking) => (b.status === 'pending' || b.status === 'confirmed') && b.date >= today;
  const upcoming = list.filter(active);
  const past = list.filter((b) => !active(b)).reverse();

  const card = (b: CustomerBooking) => {
    const isPast = b.date < today;
    return (
      <article key={b.id} className={`mybk card ${active(b) ? '' : 'faded'}`}>
        <div className="grow">
          <p className="small muted">{b.ref}</p>
          <h3>{b.serviceName}</h3>
          <p><b>{longDate(b.date)}</b>, {fmtTime(b.startMin)} to {fmtTime(b.startMin + b.durationMin)}</p>
          <p className="small muted">{fmtPrice(b.pricePence)}{b.hasTbc ? ' + items priced at appointment' : ''}{b.addons.length ? ` · ${b.addons.map((a) => a.name).join(', ')}` : ''}</p>
        </div>
        <div className="mybk-side">
          <span className={`pill ${isPast && b.status === 'confirmed' ? 'completed' : b.status}`}>{LABEL(b, isPast)}</span>
          <Link className="btn small ghost" to={`/booking/${b.id}`}>Details & messages</Link>
          {b.cancellable && <button className="btn small ghost danger-text" onClick={() => setCancelling(b)}>Cancel</button>}
          {active(b) && !b.cancellable && <span className="small muted">Within 48 hours: call to cancel</span>}
        </div>
      </article>
    );
  };

  return (
    <>
      <section className="band page-head">
        <div className="wrap head-row">
          <div><h1>My bookings</h1><p className="lede">Hi {customer.name.split(' ')[0]}. Here are your appointments.</p></div>
          <div className="row"><Link className="btn small gold" to="/book">Book again</Link><button className="btn small ghost light" onClick={signOut}>Sign out</button></div>
        </div>
      </section>
      <div className="wrap section">
        <h2>Upcoming</h2>
        {upcoming.length ? upcoming.map(card) : <div className="empty card"><p className="muted">No upcoming appointments.</p><Link className="btn" to="/book">Book an appointment</Link></div>}
        {past.length > 0 && <><h2 className="past-h">Past and cancelled</h2>{past.map(card)}</>}
        <p className="small muted acct-line">Signed in as {customer.email} · {customer.phone}. Confirmed appointments can be cancelled online up to 48 hours before.</p>
      </div>
      {cancelling && (
        <CancelDialog booking={cancelling} onClose={() => setCancelling(null)}
          onDone={(b) => { setList((l) => l!.map((x) => (x.id === b.id ? b : x))); setCancelling(null); }} />
      )}
    </>
  );
}

function CancelDialog({ booking, onClose, onDone }: { booking: CustomerBooking; onClose: () => void; onDone: (b: CustomerBooking) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { ref.current?.showModal(); }, []);
  async function go() {
    setBusy(true); setError('');
    try { onDone(await accountApi.cancel(booking.id)); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return (
    <dialog ref={ref} className="dialog" onClose={onClose}>
      <h2>Cancel this booking?</h2>
      <p>{booking.serviceName} on {longDate(booking.date)} at {fmtTime(booking.startMin)}.</p>
      <p className="small muted">The time will be released for other customers. We'll send you an email and a text to confirm. This can't be undone, but you can book again.</p>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="row end">
        <button type="button" className="btn ghost" onClick={() => ref.current?.close()}>Keep booking</button>
        <button type="button" className="btn danger" onClick={go} disabled={busy}>{busy ? 'Cancelling…' : 'Cancel booking'}</button>
      </div>
    </dialog>
  );
}
