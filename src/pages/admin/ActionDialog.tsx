import { useEffect, useRef, useState } from 'react';
import type { AdminBooking, BookingAction } from '../../../shared/types';
import { fmtTime } from '../../../shared/time';
import { shortDate } from './format';

const TEXT: Record<BookingAction, { title: string; button: string; label: string; danger?: boolean }> = {
  confirm: { title: 'Confirm booking', button: 'Confirm booking', label: 'Note to the customer (optional)' },
  decline: { title: 'Decline request', button: 'Decline request', label: 'Reason (optional)', danger: true },
  cancel: { title: 'Cancel booking', button: 'Cancel booking', label: 'Reason (optional)', danger: true },
};

type Props = {
  booking: AdminBooking;
  action: BookingAction;
  onClose: () => void;
  onDone: (b: AdminBooking) => void;
  run: (note: string) => Promise<AdminBooking>;
};

// A native <dialog>: handles focus, Escape to close and the backdrop for us.
export default function ActionDialog({ booking, action, onClose, onDone, run }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const t = TEXT[action];

  useEffect(() => { ref.current?.showModal(); }, []);

  async function go() {
    setBusy(true); setError('');
    try { onDone(await run(note)); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }

  return (
    <dialog ref={ref} className="dialog" onClose={onClose}>
      <h2>{t.title}</h2>
      <p className="muted">{booking.name} · {booking.serviceName} · {shortDate(booking.date)}, {fmtTime(booking.startMin)}</p>
      {action !== 'confirm' && <p className="small">The time will be released so other customers can book it.</p>}
      <label className="field"><span>{t.label}</span><textarea id="action-note" rows={3} maxLength={600} value={note} onChange={(e) => setNote(e.target.value)} /></label>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="row end">
        <button type="button" className="btn ghost" onClick={() => ref.current?.close()}>Back</button>
        <button type="button" className={`btn ${t.danger ? 'danger' : ''}`} onClick={go} disabled={busy}>{busy ? 'Saving…' : t.button}</button>
      </div>
    </dialog>
  );
}
