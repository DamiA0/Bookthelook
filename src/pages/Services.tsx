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
                  <Link to={`/gallery?service=${s.id}`} className="svc-img" aria-label={`Examples of ${s.name}`}><img src={serviceImage(s.art)} alt="" loading="lazy" /><span className="see">See examples</span></Link>
                  <div className="svc-body">
                    <div className="svc-top"><h3>{s.name}</h3><b className="price">{fmtPrice(s.pricePence)}</b></div>
                    <p className="muted small">{fmtDuration(s.durationMin)}</p>
                    <p>{s.description}</p>
                    {s.addons.length > 0 && (
                      <details className="addons">
                        <summary>Add-ons ({s.addons.length})</summary>
                        <ul>{s.addons.map((a) => <li key={a.id}><span>{a.name}</span><span className={a.pricePence == null ? 'tbc' : ''}>{a.pricePence == null ? 'Priced at appointment' : '+' + fmtPrice(a.pricePence)}</span></li>)}</ul>
                      </details>
                    )}
                    <div className="row svc-actions">
                      <Link className="btn small" to={`/book?service=${s.id}`}>Book this</Link>
                      <Link className="btn small ghost" to={`/gallery?service=${s.id}`}>See examples</Link>
                    </div>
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
