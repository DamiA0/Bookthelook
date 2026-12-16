import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { Booking } from '../../shared/types';
import { fmtDuration, fmtPrice, fmtTime } from '../../shared/time';
import { api } from '../lib/api';

const STATUS: Record<Booking['status'], string> = {
  pending: 'Pending review', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled',
};

export default function Confirmation() {
  const { id = '' } = useParams();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { api.booking(id).then(setBooking).catch((e) => setError(e.message)); }, [id]);

  if (error) return <div className="wrap section narrow"><div className="card center"><h1>Booking not found</h1><p className="muted">{error}</p><Link className="btn" to="/book">Make a booking</Link></div></div>;
  if (!booking) return <div className="wrap section narrow"><p className="muted">Loading…</p></div>;

  const date = new Date(booking.date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <div className="wrap section narrow">
      <div className="card done">
        <div className="tick" aria-hidden="true">✓</div>
        <h1>Request sent</h1>
        <p className="lede">Thanks {booking.name.split(' ')[0]}. Your time is held while the stylist reviews your request.</p>
        <dl className="receipt">
          <div><dt>Reference</dt><dd><b>{booking.ref}</b></dd></div>
          <div><dt>Status</dt><dd><span className={`pill ${booking.status}`}>{STATUS[booking.status]}</span></dd></div>
          <div><dt>Service</dt><dd>{booking.serviceName}</dd></div>
          <div><dt>Date</dt><dd>{date}</dd></div>
          <div><dt>Time</dt><dd>{fmtTime(booking.startMin)} to {fmtTime(booking.startMin + booking.durationMin)} ({fmtDuration(booking.durationMin)})</dd></div>
          {booking.addons.length > 0 && <div><dt>Add-ons</dt><dd>{booking.addons.map((a) => `${a.name} (${a.pricePence == null ? 'priced at appointment' : fmtPrice(a.pricePence)})`).join(', ')}</dd></div>}
          <div><dt>Estimated total</dt><dd>{fmtPrice(booking.pricePence)}{booking.hasTbc ? ' + items priced at your appointment' : ''}</dd></div>
        </dl>
        <p className="small muted">Keep this page or your reference number. Email updates are coming in a later version of this demo.</p>
        <div className="row center"><Link className="btn" to="/">Back to home</Link><Link className="btn ghost" to="/book">Book another</Link></div>
      </div>
    </div>
  );
}
