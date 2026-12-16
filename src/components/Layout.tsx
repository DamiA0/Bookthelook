import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import type { WeeklyHours } from '../../shared/types';
import { fmtTime } from '../../shared/time';
import { api } from '../lib/api';
import InstallButton from './InstallButton';
import HelpChat from './HelpChat';
import { AccountProvider, useAccount } from '../lib/account';

export function Logo() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className="logo-mark">
      <circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M14 9c8 5 8 9 0 14s-8 9 0 9M26 9c-8 5-8 9 0 14s8 9 0 9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Opening hours from the database, so they update when the owner changes them.
function OpeningHours() {
  const [hours, setHours] = useState<WeeklyHours | null>(null);
  useEffect(() => { api.hours().then(setHours).catch(() => {}); }, []);
  if (!hours) return <p className="muted">Loading…</p>;
  return (
    <p>
      {[1, 2, 3, 4, 5, 6, 0].map((d) => (
        <span key={d} className="hrs"><span>{DAY[d]}</span><span>{hours[d] ? `${fmtTime(hours[d].openMin)} to ${fmtTime(hours[d].closeMin)}` : 'Closed'}</span></span>
      ))}
    </p>
  );
}

// "My bookings" when signed in, otherwise "Sign in".
function AccountLink() {
  const { customer } = useAccount();
  if (customer === undefined) return null;
  return <NavLink to={customer ? '/account' : '/account/login'}>{customer ? 'My bookings' : 'Sign in'}</NavLink>;
}

export default function Layout() {
  return <AccountProvider><Shell /></AccountProvider>;
}

function Shell() {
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
            <NavLink to="/gallery">Gallery</NavLink>
            <AccountLink />
            <InstallButton />
            <NavLink to="/book" className="btn small gold">Book now</NavLink>
          </nav>
        </div>
      </header>
      <main id="main"><Outlet /></main>
      <footer className="site-footer">
        <div className="wrap foot">
          <div><b className="foot-logo">Book the Look</b><p>Studio 4, 21 Mercer Yard, London E8</p></div>
          <div><b>Hours</b><OpeningHours /></div>
          <div><b>Explore</b><p><Link to="/services">Services & prices</Link><br /><Link to="/book">Book an appointment</Link><br /><Link to="/admin">Studio sign-in</Link></p></div>
        </div>
        <p className="wrap small demo-line">Portfolio demo: Book the Look is an invented studio. Bookings are real records in the demo database but no appointment will take place.</p>
      </footer>
      <HelpChat />
    </>
  );
}
