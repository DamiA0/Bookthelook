import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

export function Logo() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className="logo-mark">
      <circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M14 9c8 5 8 9 0 14s-8 9 0 9M26 9c-8 5-8 9 0 14s8 9 0 9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the mobile menu and scroll to the top on every page change.
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="wrap bar">
          <Link className="logo" to="/"><Logo /><span>Book the Look</span></Link>
          <button className="menu-btn" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><span /><span /><span /></button>
          <nav className={open ? 'open' : ''} aria-label="Main">
            <NavLink to="/services">Services</NavLink>
            <NavLink to="/book" className="btn small gold">Book now</NavLink>
          </nav>
        </div>
      </header>
      <main id="main"><Outlet /></main>
      <footer className="site-footer">
        <div className="wrap foot">
          <div><b className="foot-logo">Book the Look</b><p>Studio 4, 21 Mercer Yard, London E8</p></div>
          <div><b>Hours</b><p>Tue, Wed, Fri 9:00 to 18:00<br />Thu 10:00 to 19:00 · Sat 8:00 to 17:00</p></div>
          <div><b>Explore</b><p><Link to="/services">Services & prices</Link><br /><Link to="/book">Book an appointment</Link></p></div>
        </div>
        <p className="wrap small demo-line">Portfolio demo: Book the Look is an invented studio. Bookings are real records in the demo database but no appointment will take place.</p>
      </footer>
    </>
  );
}
