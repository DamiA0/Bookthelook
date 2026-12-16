import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import type { Service } from '../../shared/types';
import { fmtDuration, fmtPrice } from '../../shared/time';
import { api } from '../lib/api';
import { CATEGORIES, serviceImage } from '../lib/catalog';

export default function Services() {
  const [services, setServices] = useState<Service[] | null>(null);
  const [error, setError] = useState('');
  const { hash } = useLocation();

  useEffect(() => { api.services().then(setServices).catch((e) => setError(e.message)); }, []);
  // Jump to a category when arriving from a link like /services#cornrows.
  useEffect(() => { if (services && hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [services, hash]);

  return (
    <>
      <section className="band page-head">
        <div className="wrap">
          <h1>Services & prices</h1>
          <p className="lede">Every price includes the style itself. Timings are a guide for a typical head of hair.</p>
          <nav className="chips" aria-label="Categories">
            {CATEGORIES.map((c) => <a key={c.id} className="chip" href={`#${c.id}`}>{c.name}</a>)}
          </nav>
        </div>
      </section>
      <div className="wrap section">
        {error && <p className="err">{error}</p>}
        {!services && !error && <p className="muted">Loading services…</p>}
        {services && CATEGORIES.map((c) => (
          <section key={c.id} id={c.id} className="svc-cat">
            <h2>{c.name}</h2>
            <p className="muted">{c.blurb}</p>
            <div className="svc-grid">
              {services.filter((s) => s.category === c.id).map((s) => (
                <article key={s.id} className="svc">
                  <img src={serviceImage(s.art)} alt="" loading="lazy" />
                  <div className="svc-body">
                    <div className="svc-top"><h3>{s.name}</h3><b className="price">{fmtPrice(s.pricePence)}</b></div>
                    <p className="muted small">{fmtDuration(s.durationMin)}</p>
                    <p>{s.description}</p>
                    <Link className="btn small" to={`/book?service=${s.id}`}>Book this</Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
