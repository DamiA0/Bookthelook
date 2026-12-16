import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { Booking, Message } from '../../shared/types';
import { fmtDuration, fmtPrice, fmtTime } from '../../shared/time';
import { EmailPreview, SmsBubble } from '../components/MessageView';
import { api } from '../lib/api';

const STATUS: Record<Booking['status'], string> = {
  pending: 'Pending review', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled',
};

const HEAD: Record<Booking['status'], { icon: string; title: string; lede: (n: string) => string }> = {
  pending: { icon: '✓', title: 'Request sent', lede: (n) => `Thanks ${n}. Your time is held while the stylist reviews your request. We've emailed you a copy.` },
  confirmed: { icon: '✓', title: "You're booked in", lede: (n) => `See you soon, ${n}. We'll send a reminder the day before.` },
  declined: { icon: '–', title: 'Request declined', lede: () => "Sorry, the stylist couldn't take this booking. The time has been released." },
  cancelled: { icon: '–', title: 'Booking cancelled', lede: () => 'This appointment has been cancelled and the time released.' },
};

// The customer's booking page: status, details, and every email and text sent about it.
export default function Confirmation() {
  const { id = '' } = useParams();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api.booking(id).then(setBooking).catch((e) => setError(e.message));
    api.messages(id).then(setMessages).catch(() => setMessages([]));
  }, [id]);

  // Load now, and again whenever the customer comes back to this tab (e.g. after the owner confirms).
  useEffect(() => {
    load();
    const onFocus = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onFocus);
    return () => document.removeEventListener('visibilitychange', onFocus);
  }, [load]);

  if (error) return <div className="wrap section narrow"><div className="card center"><h1>Booking not found</h1><p className="muted">{error}</p><Link className="btn" to="/book">Make a booking</Link></div></div>;
  if (!booking) return <div className="wrap section narrow"><p className="muted">Loading…</p></div>;

  const head = HEAD[booking.status];
  const date = new Date(booking.date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const live = messages?.some((m) => m.delivery === 'sent');

  return (
    <div className="wrap section narrow">
      <div className="card done">
        <div className={`tick ${booking.status}`} aria-hidden="true">{head.icon}</div>
        <h1>{head.title}</h1>
        <p className="lede">{head.lede(booking.name.split(' ')[0])}</p>
        <dl className="receipt">
          <div><dt>Reference</dt><dd><b>{booking.ref}</b></dd></div>
          <div><dt>Status</dt><dd><span className={`pill ${booking.status}`}>{STATUS[booking.status]}</span></dd></div>
          <div><dt>Service</dt><dd>{booking.serviceName}</dd></div>
          <div><dt>Date</dt><dd>{date}</dd></div>
          <div><dt>Time</dt><dd>{fmtTime(booking.startMin)} to {fmtTime(booking.startMin + booking.durationMin)} ({fmtDuration(booking.durationMin)})</dd></div>
          {booking.addons.length > 0 && <div><dt>Add-ons</dt><dd>{booking.addons.map((a) => `${a.name} (${a.pricePence == null ? 'priced at appointment' : fmtPrice(a.pricePence)})`).join(', ')}</dd></div>}
          <div><dt>Estimated total</dt><dd>{fmtPrice(booking.pricePence)}{booking.hasTbc ? ' + items priced at your appointment' : ''}</dd></div>
        </dl>
        <p className="small muted">You can see this booking, and cancel it if your plans change, in My bookings.</p>
        <div className="row center"><Link className="btn" to="/account">My bookings</Link><Link className="btn ghost" to="/book">Book another</Link></div>
      </div>

      <section className="card inbox" aria-labelledby="inbox-h">
        <div className="head-row">
          <h2 id="inbox-h">Your messages</h2>
          <button className="btn small ghost" onClick={load}>Refresh</button>
        </div>
        <p className="small muted">
          {live ? 'These emails were also sent to your inbox. ' : ''}
          Texts are shown here only: this demo doesn't send real SMS.
        </p>
        {!messages && <p className="muted">Loading…</p>}
        {messages?.length === 0 && <p className="muted">No messages yet.</p>}
        <div className="msgs">
          {messages?.map((m) => m.channel === 'sms'
            ? <SmsBubble key={m.id} text={m.text} to={m.to} at={m.createdAt} />
            : <EmailPreview key={m.id} subject={m.subject} to={m.to} at={m.createdAt} html={m.html} />)}
        </div>
      </section>
    </div>
  );
}
