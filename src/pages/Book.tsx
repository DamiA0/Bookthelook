import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import type { DayStatus, Service } from '../../shared/types';
import { quote } from '../../shared/pricing';
import { fmtDuration, fmtPrice, fmtTime } from '../../shared/time';
import Calendar from '../components/Calendar';
import { ApiFail, api } from '../lib/api';
import { useAccount } from '../lib/account';
import { CATEGORIES, serviceImage } from '../lib/catalog';

const thisMonth = () => new Date().toISOString().slice(0, 7);
const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
};
// Choices are kept here while the customer signs in, then restored.
const DRAFT = 'btl-booking-draft';
type Draft = { serviceId: string; addons: string[]; month: string; date: string | null; start: number | null; notes: string };
const readDraft = (): Draft | null => { try { return JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null'); } catch { return null; } };

const longDate = (d: string) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export default function Book() {
  const navigate = useNavigate();
  const { customer } = useAccount();
  const [params, setParams] = useSearchParams();
  const serviceId = params.get('service') ?? '';
  // If the customer just came back from signing in, pick up where they left off.
  const [draft] = useState(() => { const d = readDraft(); sessionStorage.removeItem(DRAFT); return d && d.serviceId === serviceId ? d : null; });
  const [addons, setAddons] = useState<string[]>(draft?.addons ?? []);

  const [services, setServices] = useState<Service[] | null>(null);
  const [month, setMonth] = useState(draft?.month ?? thisMonth());
  const [days, setDays] = useState<DayStatus[] | null>(null);
  const [date, setDate] = useState<string | null>(draft?.date ?? null);
  const [slots, setSlots] = useState<number[] | null>(null);
  const [start, setStart] = useState<number | null>(draft?.start ?? null);
  const [notes, setNotes] = useState(draft?.notes ?? '');
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [refresh, setRefresh] = useState(0); // bump to re-fetch availability

  const service = useMemo(() => services?.find((s) => s.id === serviceId) ?? null, [services, serviceId]);
  // Length and estimated price, including add-ons (same maths the server uses).
  const q = useMemo(() => (service ? quote(service, addons) : null), [service, addons]);
  const addonKey = addons.join(',');

  useEffect(() => { api.services().then(setServices).catch((e) => setError({ msg: e.message })); }, []);

  // Load the calendar whenever the service or month changes.
  useEffect(() => {
    if (!service) return;
    let live = true;
    setDays(null);
    api.month(service.id, month, addonKey ? addonKey.split(',') : []).then((r) => live && setDays(r.days)).catch((e) => live && setError({ msg: e.message }));
    return () => { live = false; };
  }, [service, month, refresh, addonKey]);

  // Load time slots when a date is picked.
  useEffect(() => {
    if (!service || !date) return;
    let live = true;
    setSlots(null);
    api.day(service.id, date, addonKey ? addonKey.split(',') : []).then((r) => {
      if (!live) return;
      setSlots(r.slots);
      // A longer appointment may no longer fit the time picked earlier.
      setStart((s) => (s != null && !r.slots.includes(s) ? null : s));
    }).catch((e) => live && setError({ msg: e.message }));
    return () => { live = false; };
  }, [service, date, refresh, addonKey]);

  function pickService(id: string) {
    setParams(id ? { service: id } : {}, { replace: true });
    setDate(null); setStart(null); setError(null); setAddons([]);
  }

  const toggleAddon = (id: string, on: boolean) => setAddons((list) => (on ? [...list, id] : list.filter((x) => x !== id)));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!service || !date || start == null) return;
    setSending(true); setError(null);
    try {
      const booking = await api.book({ serviceId: service.id, date, startMin: start, addonIds: addons, notes });
      navigate(`/booking/${booking.id}`);
    } catch (err) {
      const f = err instanceof ApiFail ? err : new ApiFail(0, {});
      setError({ msg: f.message, field: f.field });
      // Someone else took the time: refresh the calendar and slots.
      if (f.status === 409) { setStart(null); setRefresh((n) => n + 1); }
      if (f.status === 401) goSignIn('/account/login');
    } finally {
      setSending(false);
    }
  }

  // Save the choices, then go to sign in / create account and come back here.
  function goSignIn(path: string) {
    const d: Draft = { serviceId, addons, month, date, start, notes };
    sessionStorage.setItem(DRAFT, JSON.stringify(d));
    navigate(`${path}?next=${encodeURIComponent(`/book?service=${serviceId}`)}`);
  }
  const fieldErr = (f: string) => (error?.field === f ? <p className="err" role="alert">{error.msg}</p> : null);
  const ready = service && date && start != null;

  return (
    <>
      <section className="band page-head">
        <div className="wrap">
          <h1>Book an appointment</h1>
          <p className="lede">Choose a service, then a date and time. Greyed-out dates are days the stylist isn't working, has blocked off, or is fully booked.</p>
        </div>
      </section>

      <form className="wrap section book" onSubmit={submit} noValidate>
        <div className="book-steps">
          <section className="step">
            <h2><i>1</i>Service</h2>
            <label className="field">
              <span>Choose a service</span>
              <select id="service" value={serviceId} onChange={(e) => pickService(e.target.value)} disabled={!services}>
                <option value="">{services ? 'Select a service' : 'Loading…'}</option>
                {CATEGORIES.map((c) => (
                  <optgroup key={c.id} label={c.name}>
                    {services?.filter((s) => s.category === c.id).map((s) => (
                      <option key={s.id} value={s.id}>{s.name} · {fmtPrice(s.pricePence)} · {fmtDuration(s.durationMin)}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {service && (
              <div className="svc-pick">
                <img src={serviceImage(service.art)} alt="" />
                <div><b>{service.name}</b><p className="muted small">{service.description}</p><Link className="link small" to={`/gallery?service=${service.id}`}>See examples of this style</Link></div>
              </div>
            )}
            {service && service.addons.length > 0 && (
              <fieldset className="addon-list">
                <legend>Add-ons <span className="muted">(optional)</span></legend>
                {service.addons.map((a) => (
                  <label key={a.id} className="check addon">
                    <input type="checkbox" id={`addon-${a.id}`} checked={addons.includes(a.id)} onChange={(e) => toggleAddon(a.id, e.target.checked)} />
                    <span className="grow">{a.name}{a.extraMin ? <small className="muted"> · adds {fmtDuration(a.extraMin)}</small> : null}{a.note && a.pricePence == null ? <small className="muted block">{a.note}</small> : null}</span>
                    <span className={a.pricePence == null ? 'tbc' : 'addon-price'}>{a.pricePence == null ? 'Priced at appointment' : '+' + fmtPrice(a.pricePence)}</span>
                  </label>
                ))}
              </fieldset>
            )}
          </section>

          <section className={`step ${service ? '' : 'off'}`}>
            <h2><i>2</i>Date</h2>
            {service ? (
              <Calendar month={month} days={days} selected={date} canGoBack={month > thisMonth()}
                onSelect={(d) => { setDate(d); setStart(null); setError(null); }}
                onMonth={(n) => setMonth(shiftMonth(month, n))} />
            ) : <p className="muted">Choose a service first so the calendar can show days with enough time.</p>}
          </section>

          <section className={`step ${date ? '' : 'off'}`}>
            <h2><i>3</i>Time</h2>
            {!date && <p className="muted">Pick a date to see available times.</p>}
            {date && !slots && <p className="muted">Loading times…</p>}
            {date && slots && (slots.length ? (
              <>
                <p className="muted small">{longDate(date)} · lasts about {fmtDuration(q!.durationMin)}</p>
                <div className="slots" role="group" aria-label="Start times">
                  {slots.map((t) => (
                    <button type="button" key={t} className={`slot ${start === t ? 'sel' : ''}`} aria-pressed={start === t} onClick={() => setStart(t)}>{fmtTime(t)}</button>
                  ))}
                </div>
              </>
            ) : <p className="muted">No times left on this day. Please choose another date.</p>)}
            {fieldErr('startMin')}
          </section>

          <section className={`step ${ready ? '' : 'off'}`}>
            <h2><i>4</i>Your details</h2>
            {customer === undefined && <p className="muted">Checking your account…</p>}
            {customer === null && (
              <div className="signin-box">
                <p><b>Sign in to send your request.</b> You need a free account to book, so you can see and cancel your bookings later. Your choices so far will be kept.</p>
                <div className="row">
                  <button type="button" className="btn" onClick={() => goSignIn('/account/signup')}>Create account</button>
                  <button type="button" className="btn ghost" onClick={() => goSignIn('/account/login')}>Sign in</button>
                </div>
              </div>
            )}
            {customer && (
              <p className="booking-as">Booking as <b>{customer.name}</b> · {customer.email} · {customer.phone}. We'll send updates by email and text.</p>
            )}
            <label className="field">
              <span>Message to the stylist <small className="muted">optional: length, inspiration, allergies</small></span>
              <textarea id="notes" rows={4} maxLength={600} value={notes} onChange={(e) => setNotes(e.target.value)} />
              {fieldErr('notes')}
            </label>
          </section>
        </div>

        <aside className="summary card">
          <h2>Your booking</h2>
          {service ? (
            <dl>
              <div><dt>Service</dt><dd className="split">{service.name}<span>{fmtPrice(service.pricePence)}</span></dd></div>
              {q!.chosen.map((a) => (
                <div key={a.id}><dt /><dd className="split sub">{a.name}<span className={a.pricePence == null ? 'tbc' : ''}>{a.pricePence == null ? 'On the day' : '+' + fmtPrice(a.pricePence)}</span></dd></div>
              ))}
              <div><dt>Date</dt><dd>{date ? longDate(date) : <span className="muted">Not chosen</span>}</dd></div>
              <div><dt>Time</dt><dd>{start != null ? `${fmtTime(start)} to ${fmtTime(start + q!.durationMin)}` : <span className="muted">Not chosen</span>}</dd></div>
              <div><dt>Length</dt><dd>{fmtDuration(q!.durationMin)}</dd></div>
            </dl>
          ) : <p className="muted">Choose a service to start.</p>}
          {q && <div className="total"><span>Estimated total</span><b>{fmtPrice(q.pricePence)}</b></div>}
          {q?.hasTbc && <p className="small muted">Plus add-ons priced at your appointment.</p>}
          {error && !error.field && <p className="err" role="alert">{error.msg}</p>}
          {customer === null
            ? <button className="btn block gold" type="button" disabled={!ready} onClick={() => goSignIn('/account/login')}>Sign in to request</button>
            : <button className="btn block gold" type="submit" disabled={!ready || sending || !customer}>{sending ? 'Sending…' : 'Request booking'}</button>}
          <p className="small muted">Nothing is charged now. The stylist reviews each request and confirms it. <Link to="/services">See all services</Link></p>
        </aside>
      </form>
    </>
  );
}
