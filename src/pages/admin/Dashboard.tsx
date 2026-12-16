import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import type { AdminBooking, BookingAction } from '../../../shared/types';
import { addDays, fmtDuration, fmtPrice, fmtTime, nowIn } from '../../../shared/time';
import { adminApi } from '../../lib/api';
import ActionDialog from './ActionDialog';
import Availability from './Availability';
import MessageDialog from './MessageDialog';
import Outbox from './Outbox';
import { STATUS_LABEL, longDate, shortDate, type ShownStatus } from './format';

type Tab = 'requests' | 'upcoming' | 'all' | 'messages' | 'availability';
const today = () => nowIn('Europe/London').date;

// Past confirmed bookings are shown as "completed".
const shown = (b: AdminBooking): ShownStatus => (b.status === 'confirmed' && b.date < today() ? 'completed' : b.status);

export default function Dashboard() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [tab, setTab] = useState<Tab>('requests');
  const [dialog, setDialog] = useState<{ b: AdminBooking; action: BookingAction } | null>(null);
  const [filter, setFilter] = useState<'all' | ShownStatus>('all');
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [messageTo, setMessageTo] = useState<AdminBooking | null>(null);
  const [sentCount, setSentCount] = useState(0); // bumps to refresh the Messages tab

  // Check sign-in, then load bookings. A 401 sends the user to the login page.
  useEffect(() => {
    adminApi.me().then(({ admin }) => {
      if (!admin) return navigate('/admin/login', { replace: true });
      setReady(true);
      return adminApi.bookings().then(setBookings);
    }).catch((e) => setError(e.message));
  }, [navigate]);

  const t = today();
  const pending = useMemo(() => bookings.filter((b) => b.status === 'pending').sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin), [bookings]);
  const upcoming = useMemo(() => bookings.filter((b) => b.status === 'confirmed' && b.date >= t).sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin), [bookings, t]);
  const week = upcoming.filter((b) => b.date <= addDays(t, 7));
  const revenue = upcoming.reduce((s, b) => s + b.pricePence, 0);

  const replace = (nb: AdminBooking) => setBookings((list) => list.map((b) => (b.id === nb.id ? nb : b)));
  const open = (b: AdminBooking, action: BookingAction) => setDialog({ b, action });

  async function logout() { await adminApi.logout().catch(() => {}); navigate('/admin/login'); }

  if (!ready) return <div className="wrap section"><p className="muted">{error || 'Loading…'}</p></div>;

  const contact = (b: AdminBooking) => (
    <p className="small"><a href={`mailto:${b.email}`}>{b.email}</a> · <a href={`tel:${b.phone.replace(/\s/g, '')}`}>{b.phone}</a></p>
  );

  const byDay = upcoming.reduce<Record<string, AdminBooking[]>>((acc, b) => ((acc[b.date] ||= []).push(b), acc), {});
  const all = bookings.filter((b) => (filter === 'all' || shown(b) === filter) && (!q || (b.name + b.email + b.ref + b.phone).toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <section className="band page-head">
        <div className="wrap">
          <div className="head-row">
            <div><h1>Studio</h1><p className="lede">Review requests, manage bookings and set when you're available.</p></div>
            <button className="btn ghost light small" onClick={logout}>Sign out</button>
          </div>
          <div className="kpis">
            <div><b>{pending.length}</b><span>requests to review</span></div>
            <div><b>{week.length}</b><span>confirmed in the next 7 days</span></div>
            <div><b>{upcoming.length}</b><span>upcoming appointments</span></div>
            <div><b>{fmtPrice(revenue)}</b><span>upcoming booked value</span></div>
          </div>
        </div>
      </section>

      <div className="wrap section">
        <nav className="tabs" role="tablist">
          {([['requests', `Requests (${pending.length})`], ['upcoming', 'Upcoming'], ['all', 'All bookings'], ['messages', 'Messages'], ['availability', 'Availability']] as [Tab, string][]).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={`tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>

        {tab === 'requests' && (pending.length ? pending.map((b) => (
          <article key={b.id} className="req card">
            <div className="grow">
              <p className="small muted">{b.ref} · requested {new Date(b.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
              <h3>{b.name} <span className="muted">· {b.serviceName}</span></h3>
              <p><b>{longDate(b.date)}</b>, {fmtTime(b.startMin)} to {fmtTime(b.startMin + b.durationMin)} ({fmtDuration(b.durationMin)}) · {fmtPrice(b.pricePence)}{b.hasTbc ? ' + on the day' : ''}</p>
              {b.addons.length > 0 && <p className="small">Add-ons: {b.addons.map((a) => `${a.name} (${a.pricePence == null ? 'on the day' : fmtPrice(a.pricePence)})`).join(', ')}</p>}
              {contact(b)}
              {b.notes && <p className="note">“{b.notes}”</p>}
            </div>
            <div className="req-actions">
              <button className="btn small" onClick={() => open(b, 'confirm')}>Confirm</button>
              <button className="btn small ghost" onClick={() => open(b, 'decline')}>Decline</button>
              <button className="btn small ghost" onClick={() => setMessageTo(b)}>Message</button>
            </div>
          </article>
        )) : <div className="empty"><h3>All caught up</h3><p className="muted">New booking requests will appear here.</p></div>)}

        {tab === 'upcoming' && (Object.keys(byDay).length ? Object.entries(byDay).map(([day, list]) => (
          <section key={day} className="day-group">
            <h3>{longDate(day)}</h3>
            {list.map((b) => (
              <div key={b.id} className="sched">
                <div className="time"><b>{fmtTime(b.startMin)}</b><span>{fmtTime(b.startMin + b.durationMin)}</span></div>
                <div className="grow"><b>{b.name}</b> · {b.serviceName}<div className="muted small">{b.phone} · {b.ref}</div></div>
                <button className="btn small ghost" onClick={() => setMessageTo(b)}>Message</button>
                <button className="btn small ghost danger-text" onClick={() => open(b, 'cancel')}>Cancel</button>
              </div>
            ))}
          </section>
        )) : <div className="empty"><h3>No upcoming appointments</h3><p className="muted">Confirmed bookings will be listed here by day.</p></div>)}

        {tab === 'all' && (
          <>
            <div className="toolbar">
              <input id="search" type="search" placeholder="Search name, email, phone or reference" value={q} onChange={(e) => setQ(e.target.value)} />
              <select id="status-filter" aria-label="Status" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
                <option value="all">All statuses</option>
                {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Ref</th><th>Customer</th><th>Service</th><th>When</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {all.map((b) => {
                    const s = shown(b);
                    return (
                      <tr key={b.id}>
                        <td data-l="Ref">{b.ref}</td>
                        <td data-l="Customer">{b.name}<div className="muted small">{b.phone}</div></td>
                        <td data-l="Service">{b.serviceName}</td>
                        <td data-l="When">{shortDate(b.date)}, {fmtTime(b.startMin)}</td>
                        <td data-l="Status"><span className={`pill ${s}`}>{STATUS_LABEL[s]}</span>{b.cancelledBy === 'customer' && <div className="muted small">by customer</div>}{b.ownerNote && <div className="muted small">“{b.ownerNote}”</div>}</td>
                        <td className="actions">
                          {b.status === 'pending' && <><button className="btn small" onClick={() => open(b, 'confirm')}>Confirm</button><button className="btn small ghost" onClick={() => open(b, 'decline')}>Decline</button></>}
                          {s === 'confirmed' && <button className="btn small ghost danger-text" onClick={() => open(b, 'cancel')}>Cancel</button>}
                          <button className="btn small ghost" onClick={() => setMessageTo(b)}>Message</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!all.length && <p className="muted">No bookings match.</p>}
            </div>
          </>
        )}

        {tab === 'messages' && <Outbox version={sentCount} />}
        {tab === 'availability' && <Availability />}
      </div>

      {dialog && (
        <ActionDialog booking={dialog.b} action={dialog.action}
          run={(note) => adminApi.act(dialog.b.id, dialog.action, note)}
          onDone={(b) => { replace(b); setDialog(null); setSentCount((n) => n + 1); }}
          onClose={() => setDialog(null)} />
      )}
      {messageTo && <MessageDialog booking={messageTo} onClose={() => setMessageTo(null)} onSent={() => setSentCount((n) => n + 1)} />}
    </>
  );
}
