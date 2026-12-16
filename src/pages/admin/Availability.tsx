import { useEffect, useState, type FormEvent } from 'react';
import type { Schedule, WeeklyHours } from '../../../shared/types';
import { fmtTime } from '../../../shared/time';
import { adminApi } from '../../lib/api';
import { longDate } from './format';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ORDER = [1, 2, 3, 4, 5, 6, 0]; // show Monday first
const TIMES = Array.from({ length: 49 }, (_, i) => i * 30); // 00:00 to 24:00 in 30-minute steps

// The owner's own schedule. Whatever is set here decides which dates
// customers see greyed out on the booking calendar.
export default function Availability() {
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [hours, setHours] = useState<WeeklyHours>([]);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [off, setOff] = useState({ date: '', reason: '' });

  const load = (s: Schedule) => { setSchedule(s); setHours(s.hours); };
  useEffect(() => { adminApi.schedule().then(load).catch((e) => setError(e.message)); }, []);

  const setDay = (d: number, v: WeeklyHours[number]) => { const next = [...hours]; next[d] = v; setHours(next); setMsg(''); };

  async function saveHours() {
    setError(''); setMsg('');
    try { load(await adminApi.saveHours(hours)); setMsg('Working hours saved. The booking calendar now uses them.'); }
    catch (e) { setError((e as Error).message); }
  }

  async function addOff(e: FormEvent) {
    e.preventDefault(); setError(''); setMsg('');
    try {
      const s = await adminApi.addTimeOff(off.date, off.reason);
      load(s);
      const n = s.timeOff.find((t) => t.date === off.date)?.bookings ?? 0;
      setMsg(n ? `Day off added. Note: you already have ${n} booking${n > 1 ? 's' : ''} that day; they have not been cancelled.` : 'Day off added.');
      setOff({ date: '', reason: '' });
    } catch (e) { setError((e as Error).message); }
  }

  if (!schedule) return <p className="muted">{error || 'Loading…'}</p>;
  const changed = JSON.stringify(hours) !== JSON.stringify(schedule.hours);

  return (
    <div className="avail">
      <section className="card">
        <h2>Working hours</h2>
        <p className="muted small">Days you don't work are greyed out on the customer calendar.</p>
        <div className="hours-list">
          {ORDER.map((d) => {
            const h = hours[d];
            return (
              <div key={d} className="hours-row">
                <label className="check"><input type="checkbox" id={`work-${d}`} checked={!!h} onChange={(e) => setDay(d, e.target.checked ? { openMin: 540, closeMin: 1080 } : null)} /><span>{DAYS[d]}</span></label>
                {h ? (
                  <span className="times">
                    <select id={`open-${d}`} aria-label={`${DAYS[d]} start`} value={h.openMin} onChange={(e) => setDay(d, { ...h, openMin: Number(e.target.value) })}>
                      {TIMES.slice(0, -1).map((t) => <option key={t} value={t}>{fmtTime(t)}</option>)}
                    </select>
                    <span>to</span>
                    <select id={`close-${d}`} aria-label={`${DAYS[d]} finish`} value={h.closeMin} onChange={(e) => setDay(d, { ...h, closeMin: Number(e.target.value) })}>
                      {TIMES.slice(1).map((t) => <option key={t} value={t}>{t === 1440 ? '24:00' : fmtTime(t)}</option>)}
                    </select>
                  </span>
                ) : <span className="muted">Not working</span>}
              </div>
            );
          })}
        </div>
        <button className="btn" onClick={saveHours} disabled={!changed}>Save working hours</button>
      </section>

      <section className="card">
        <h2>Days off</h2>
        <p className="muted small">Holidays, training or personal days. Customers can't book these dates.</p>
        <form className="off-form" onSubmit={addOff}>
          <label className="field"><span>Date</span><input id="off-date" type="date" required value={off.date} onChange={(e) => setOff({ ...off, date: e.target.value })} /></label>
          <label className="field"><span>Reason <small className="muted">only you see this</small></span><input id="off-reason" maxLength={80} value={off.reason} onChange={(e) => setOff({ ...off, reason: e.target.value })} placeholder="e.g. Holiday" /></label>
          <button className="btn" type="submit">Add day off</button>
        </form>
        <ul className="off-list">
          {schedule.timeOff.length ? schedule.timeOff.map((t) => (
            <li key={t.date}>
              <span><b>{longDate(t.date)}</b>{t.reason ? ` · ${t.reason}` : ''}{t.bookings ? <em className="warn"> · {t.bookings} booking{t.bookings > 1 ? 's' : ''} that day</em> : null}</span>
              <button className="link" onClick={async () => load(await adminApi.removeTimeOff(t.date))}>Remove</button>
            </li>
          )) : <li className="muted">No upcoming days off.</li>}
        </ul>
      </section>
      {(msg || error) && <p className={error ? 'err' : 'ok-msg'} role="status">{error || msg}</p>}
    </div>
  );
}
