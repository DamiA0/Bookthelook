import { Link } from 'react-router';
import { artURL } from '../lib/art';
import { CATEGORIES } from '../lib/catalog';

const HERO = [['knotless', 17], ['stitch', 59], ['boho', 24]] as const;
const CAT_ART: Record<string, string> = { braids: 'box', cornrows: 'cornrows', twists: 'senegalese', locs: 'fauxlocs', natural: 'curls' };

export default function Home() {
  return (
    <>
      <section className="hero band">
        <div className="wrap hero-grid">
          <div>
            <h1>Braids, cornrows and natural hair, booked in a minute.</h1>
            <p className="lede">See every style with its price and how long it takes, pick a date that suits you, and request your appointment online. No account needed.</p>
            <div className="row">
              <Link className="btn gold" to="/book">Book an appointment</Link>
              <Link className="btn ghost light" to="/services">Services & prices</Link>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            {HERO.map(([art, seed], i) => <figure key={art} className={`arch a${i}`}><img src={artURL(art, seed)} alt="" /></figure>)}
          </div>
        </div>
      </section>

      <section className="wrap section">
        <div className="sec-head"><h2>Find your style</h2><Link to="/services" className="more">All services and prices</Link></div>
        <div className="cats">
          {CATEGORIES.map((c, i) => (
            <Link key={c.id} className="cat" to={`/services#${c.id}`}>
              <img src={artURL(CAT_ART[c.id], i * 11 + 5)} alt="" loading="lazy" />
              <span className="cat-body"><b>{c.name}</b></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="band soft">
        <div className="wrap section">
          <h2>How booking works</h2>
          <ol className="steps">
            <li><b>Choose a service</b><span>Prices and timings are listed up front.</span></li>
            <li><b>Pick a date and time</b><span>Greyed-out dates are days the stylist isn't working or is fully booked.</span></li>
            <li><b>Send your request</b><span>Add a message about the look you want.</span></li>
            <li><b>Get confirmed</b><span>The stylist reviews every request and confirms it.</span></li>
          </ol>
        </div>
      </section>
    </>
  );
}
