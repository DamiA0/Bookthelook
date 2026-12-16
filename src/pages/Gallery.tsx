import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { Service } from '../../shared/types';
import { fmtDuration, fmtPrice } from '../../shared/time';
import { api } from '../lib/api';
import { artURL } from '../lib/art';
import { CATEGORIES } from '../lib/catalog';

type Look = { id: string; service: Service; src: string; caption: string };
const LOOKS_PER_SERVICE = 3;

// Example looks for every service. They're generated illustrations for now;
// real photos could replace `src` later without changing this page.
function looksFor(services: Service[]): Look[] {
  return services.flatMap((s, i) =>
    Array.from({ length: LOOKS_PER_SERVICE }, (_, k) => ({
      id: `${s.id}-${k}`,
      service: s,
      src: artURL(s.art ?? 'cornrows', i * 7 + k * 13 + 3),
      caption: s.name,
    }))
  );
}

export default function Gallery() {
  const [params, setParams] = useSearchParams();
  const [services, setServices] = useState<Service[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<number | null>(null); // index into `visible`

  useEffect(() => { api.services().then(setServices).catch((e) => setError(e.message)); }, []);

  // Filters live in the URL (?cat=cornrows or ?service=feed-in) so they can be shared and bookmarked.
  const serviceFilter = params.get('service') ?? '';
  const chosenService = services?.find((s) => s.id === serviceFilter);
  const cat = chosenService?.category ?? params.get('cat') ?? 'all';

  const looks = useMemo(() => (services ? looksFor(services) : []), [services]);
  const cats = cat === 'all' ? CATEGORIES : CATEGORIES.filter((c) => c.id === cat);
  const visible = looks.filter((l) => (cat === 'all' || l.service.category === cat) && (!serviceFilter || l.service.id === serviceFilter));

  const setFilter = (next: { cat?: string; service?: string }) => {
    setParams(next.service ? { service: next.service } : next.cat && next.cat !== 'all' ? { cat: next.cat } : {}, { replace: true });
  };

  return (
    <>
      <section className="band page-head">
        <div className="wrap">
          <h1>Gallery</h1>
          <p className="lede">Every style has its own column. Filter by category or a single service, then tap a look to see it larger and book it.</p>
          <div className="chips" role="toolbar" aria-label="Filter by category">
            <button className={`chip ${cat === 'all' ? 'on' : ''}`} onClick={() => setFilter({ cat: 'all' })}>All styles</button>
            {CATEGORIES.map((c) => (
              <button key={c.id} className={`chip ${cat === c.id ? 'on' : ''}`} aria-pressed={cat === c.id} onClick={() => setFilter({ cat: c.id })}>{c.name}</button>
            ))}
          </div>
          {cat !== 'all' && services && (
            <div className="chips sub" role="toolbar" aria-label="Filter by service">
              <button className={`chip ${!serviceFilter ? 'on' : ''}`} onClick={() => setFilter({ cat })}>All {CATEGORIES.find((c) => c.id === cat)?.name.toLowerCase()}</button>
              {services.filter((s) => s.category === cat).map((s) => (
                <button key={s.id} className={`chip ${serviceFilter === s.id ? 'on' : ''}`} aria-pressed={serviceFilter === s.id} onClick={() => setFilter({ service: s.id })}>{s.name}</button>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="wrap section">
        {error && <p className="err">{error}</p>}
        {!services && !error && <p className="muted">Loading…</p>}
        {services && (
          <div className={`gal-cols ${cats.length === 1 ? 'single' : ''}`}>
            {cats.map((c) => {
              const list = visible.filter((l) => l.service.category === c.id);
              return (
                <section key={c.id} className="gal-col" aria-label={c.name}>
                  <header><h2>{c.name}</h2><span className="muted small">{list.length} looks</span></header>
                  <div className="gal-items">
                    {list.map((l) => (
                      <button key={l.id} className="shot" onClick={() => setOpen(visible.indexOf(l))} aria-label={`View ${l.caption}`}>
                        <img src={l.src} alt="" loading="lazy" />
                        <span>{l.caption}</span>
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
        <p className="small muted gal-note">Looks are illustrated for this demo.</p>
      </div>

      {open != null && visible[open] && (
        <Lightbox look={visible[open]} index={open} total={visible.length} onClose={() => setOpen(null)}
          onStep={(d) => setOpen((i) => ((i ?? 0) + d + visible.length) % visible.length)} />
      )}
    </>
  );
}

function Lightbox({ look, index, total, onClose, onStep }: { look: Look; index: number; total: number; onClose: () => void; onStep: (d: number) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const s = look.service;
  return (
    <dialog ref={ref} className="dialog lightbox" onClose={onClose}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') onStep(1); if (e.key === 'ArrowLeft') onStep(-1); }}>
      <button className="x" onClick={() => ref.current?.close()} aria-label="Close">×</button>
      <div className="lb">
        <img src={look.src} alt={`${look.caption} example`} />
        <div className="lb-side">
          <span className="muted small">{index + 1} of {total}</span>
          <h2>{s.name}</h2>
          <p>{s.description}</p>
          <p><b>{fmtPrice(s.pricePence)}</b> <span className="muted">· {fmtDuration(s.durationMin)}</span></p>
          <Link className="btn gold" to={`/book?service=${s.id}`}>Book this look</Link>
          <div className="row lb-nav">
            <button className="btn ghost small" onClick={() => onStep(-1)}>‹ Previous</button>
            <button className="btn ghost small" onClick={() => onStep(1)}>Next ›</button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
