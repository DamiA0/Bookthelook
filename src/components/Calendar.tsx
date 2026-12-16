import type { DayStatus, UnavailableReason } from '../../shared/types';

const REASON: Record<UnavailableReason, string> = {
  past: 'Past date',
  'not-open-yet': 'Not open for booking yet',
  'day-off': 'Not working this day',
  'time-off': 'Unavailable',
  'fully-booked': 'Fully booked',
};

type Props = {
  month: string; // 'YYYY-MM'
  days: DayStatus[] | null; // null while loading
  selected: string | null;
  canGoBack: boolean;
  onSelect: (date: string) => void;
  onMonth: (delta: number) => void;
};

// Month grid. Dates the owner isn't working, has blocked, or has no room
// for this service are greyed out with an X and can't be picked.
export default function Calendar({ month, days, selected, canGoBack, onSelect, onMonth }: Props) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7; // weeks start on Monday
  const title = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className="cal">
      <div className="cal-head">
        <button type="button" className="icon" onClick={() => onMonth(-1)} disabled={!canGoBack} aria-label="Previous month">‹</button>
        <b aria-live="polite">{title}</b>
        <button type="button" className="icon" onClick={() => onMonth(1)} aria-label="Next month">›</button>
      </div>
      <div className={`cal-grid ${days ? '' : 'loading'}`}>
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="dow">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={'e' + i} />)}
        {(days ?? []).map((d) => {
          const n = Number(d.date.slice(8));
          const label = new Date(d.date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
          return d.available ? (
            <button type="button" key={d.date} className={`day ok ${selected === d.date ? 'sel' : ''}`} onClick={() => onSelect(d.date)}
              aria-pressed={selected === d.date} aria-label={`${label}, available`} title={`${d.freeSlots} start times free`}>
              <span>{n}</span>
            </button>
          ) : (
            <button type="button" key={d.date} className="day na" disabled aria-label={`${label}, ${REASON[d.reason]}`} title={REASON[d.reason]}>
              <span>{n}</span>
            </button>
          );
        })}
      </div>
      <div className="legend">
        <span><i className="k ok" />Available</span>
        <span><i className="k sel" />Selected</span>
        <span><i className="k na" />Unavailable</span>
      </div>
    </div>
  );
}
