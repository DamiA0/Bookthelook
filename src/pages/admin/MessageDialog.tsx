import { useEffect, useRef, useState } from 'react';
import type { AdminBooking, Channel } from '../../../shared/types';
import { adminApi } from '../../lib/api';

// The owner writes their own message to a customer, by email, text or both.
export default function MessageDialog({ booking, onClose, onSent }: { booking: AdminBooking; onClose: () => void; onSent: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [channels, setChannels] = useState<Channel[]>(['email', 'sms']);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => { ref.current?.showModal(); }, []);
  const toggle = (c: Channel, on: boolean) => setChannels((l) => (on ? [...l, c] : l.filter((x) => x !== c)));

  async function send() {
    setBusy(true); setError('');
    try {
      const sent = await adminApi.message(booking.id, { channels, subject, body });
      const how = sent.map((m) => (m.channel === 'email' ? (m.delivery === 'sent' ? 'emailed' : 'email saved to their inbox page') : 'text saved to their inbox page'));
      setDone(`Sent: ${how.join(', ')}.`);
      onSent();
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  const smsLength = `Book the Look: ${body.trim()}`.length;

  return (
    <dialog ref={ref} className="dialog" onClose={onClose}>
      <h2>Message {booking.name.split(' ')[0]}</h2>
      <p className="muted small">{booking.email} · {booking.phone} · {booking.ref}</p>
      {done ? (
        <>
          <p className="ok-msg" role="status">{done}</p>
          <div className="row end"><button className="btn" onClick={() => ref.current?.close()}>Done</button></div>
        </>
      ) : (
        <>
          <fieldset className="row channels">
            <legend className="small muted">Send by</legend>
            <label className="check"><input type="checkbox" id="ch-email" checked={channels.includes('email')} onChange={(e) => toggle('email', e.target.checked)} /><span>Email</span></label>
            <label className="check"><input type="checkbox" id="ch-sms" checked={channels.includes('sms')} onChange={(e) => toggle('sms', e.target.checked)} /><span>Text</span></label>
          </fieldset>
          {channels.includes('email') && (
            <label className="field"><span>Email subject</span><input id="msg-subject" maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="A message from the studio" /></label>
          )}
          <label className="field">
            <span>Message</span>
            <textarea id="msg-body" rows={5} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="e.g. Please bring your own beads if you have a colour in mind." />
            {channels.includes('sms') && <small className="muted">{smsLength > 160 ? `Text is ${Math.ceil(smsLength / 153)} parts long` : `${smsLength}/160 characters for one text`}</small>}
          </label>
          {error && <p className="err" role="alert">{error}</p>}
          <div className="row end">
            <button type="button" className="btn ghost" onClick={() => ref.current?.close()}>Cancel</button>
            <button type="button" className="btn" onClick={send} disabled={busy || !channels.length || !body.trim()}>{busy ? 'Sending…' : 'Send message'}</button>
          </div>
        </>
      )}
    </dialog>
  );
}
