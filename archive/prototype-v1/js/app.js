import { BRAND, HOURS, CATEGORIES, SERVICES, ADDONS, GALLERY, serviceById, catById } from './data.js';
import { artURL } from './art.js';
import * as S from './store.js';
import { priceSummary } from './notify.js';
import { esc, ymd, parseYmd, today, addDays, fmtTime, fmtDur, fmtDate, fmtShort, money, fmtStamp, pad } from './util.js';

const $ = (sel, el = document) => el.querySelector(sel);
const app = $('#app');

const ROUTES = ['home', 'services', 'gallery', 'book', 'account', 'login', 'signup', 'studio'];
const ui = {
  gallery: { cat: 'all', service: 'all' },
  book: { serviceId: null, addons: [], date: null, start: null, notes: '', month: null, done: null },
  studio: { tab: 'requests', filter: 'all', q: '', month: null },
  inbox: { channel: 'all', who: 'all', open: null },
  next: null,
  lightbox: null,
};

// ---------- helpers ----------
const route = () => { const r = location.hash.replace(/^#/, ''); return ROUTES.includes(r) ? r : 'home'; };
const go = (r) => { if (location.hash === '#' + r) render(); else location.hash = r; };
const img = (item) => item.src || artURL(item.art, item.seed);
const fromPrice = (cat) => Math.min(...SERVICES.filter((s) => s.cat === cat).map((s) => s.price));
const STATUS = { pending: 'Pending review', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled', completed: 'Completed' };
const pill = (st) => `<span class="pill ${st}">${STATUS[st]}</span>`;
const galleryItems = () => GALLERY.concat(S.uploads());

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => t.classList.add('out'), 3600);
  setTimeout(() => t.remove(), 4200);
}

function modal(html, onMount) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="scrim" data-act="close-modal"></div><div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  root.hidden = false;
  document.body.classList.add('locked');
  const first = root.querySelector('textarea, input, button:not([data-act=close-modal])');
  first?.focus();
  onMount?.(root);
}
function closeModal() {
  const root = $('#modal-root');
  root.hidden = true; root.innerHTML = '';
  ui.lightbox = null;
  document.body.classList.remove('locked');
  if (dirty) { dirty = false; rerenderKeepScroll(); }
}
let dirty = false;

// ---------- header / footer ----------
function renderHeader() {
  const u = S.currentUser();
  const r = route();
  const link = (id, label) => `<a href="#${id}" class="${r === id ? 'on' : ''}">${label}</a>`;
  $('#nav').innerHTML = `
    ${link('services', 'Services')}
    ${link('gallery', 'Gallery')}
    ${link('book', 'Book')}
    ${u && u.role === 'client' ? link('account', 'My bookings') : ''}
    ${u && u.role === 'owner' ? link('studio', 'Studio') : ''}
    ${u ? `<button class="link" data-act="logout">Log out</button>` : link('login', 'Log in')}
    <button class="btn small gold" data-act="install">Get the app</button>`;
  const n = S.unreadCount();
  $('#inbox-count').textContent = n;
  $('#inbox-count').hidden = !n;
}

// ---------- views ----------
const views = {};

views.home = () => {
  const feature = [GALLERY.find((g) => g.serviceId === 'knotless-medium'), GALLERY.find((g) => g.serviceId === 'stitch-braids'), GALLERY.find((g) => g.serviceId === 'boho-knotless')];
  const strip = CATEGORIES.map((c) => GALLERY.find((g) => g.cat === c.id && g.seed % 2));
  return `
  <section class="hero band">
    <div class="wrap hero-grid">
      <div class="hero-copy">
        <h1>Braids, cornrows and natural hair, booked in a minute.</h1>
        <p class="lede">Browse every style with real prices, see examples of each look, and request a time that suits you. ${esc(BRAND.owner)} reviews every booking personally and you'll hear back by email and text.</p>
        <div class="row">
          <a class="btn gold" href="#book">Book an appointment</a>
          <a class="btn ghost light" href="#gallery">Browse the gallery</a>
        </div>
        <ul class="facts">
          <li><b>14</b> signature styles</li>
          <li><b>Tue to Sat</b> appointments</li>
          <li><b>London E8</b> private studio</li>
        </ul>
      </div>
      <div class="hero-art">
        ${feature.map((g, i) => `<figure class="arch a${i}"><img src="${img(g)}" alt="${esc(g.title)} example"></figure>`).join('')}
      </div>
    </div>
  </section>

  <section class="wrap section">
    <div class="sec-head"><h2>Find your style</h2><a href="#services" class="more">All services and prices</a></div>
    <div class="cats">
      ${CATEGORIES.map((c, i) => `
        <a class="cat" href="#gallery" data-act="gallery-cat" data-cat="${c.id}">
          <img src="${img(strip[i])}" alt="">
          <span class="cat-body"><b>${esc(c.name)}</b><span>from ${money(fromPrice(c.id))}</span></span>
        </a>`).join('')}
    </div>
  </section>

  <section class="band soft">
    <div class="wrap section">
      <h2>How booking works</h2>
      <ol class="steps">
        <li><b>Choose your look</b><span>Pick a service and any add-ons. Some extras are priced on the day.</span></li>
        <li><b>Pick a date and time</b><span>Only free slots are shown. Greyed-out dates are closed or full.</span></li>
        <li><b>We review it</b><span>You'll get an email straight away saying your request is being reviewed.</span></li>
        <li><b>Confirmed by email and text</b><span>Plus a reminder text the day before. Cancel any time from your account.</span></li>
      </ol>
    </div>
  </section>

  <section class="wrap section">
    <div class="sec-head"><h2>Recent work</h2><a href="#gallery" class="more">Open the gallery</a></div>
    <div class="scroller" tabindex="0" aria-label="Recent work">
      ${GALLERY.filter((g) => g.seed % 3 === 0).slice(0, 12).map((g) => `
        <button class="shot" data-act="lightbox" data-id="${g.id}"><img src="${img(g)}" alt="${esc(g.title)}" loading="lazy"><span>${esc(g.title)}</span></button>`).join('')}
    </div>
  </section>

  <section class="band deep">
    <div class="wrap section app-band">
      <div>
        <h2>Keep the studio on your home screen</h2>
        <p>Install Book the Look on your phone to book, check and cancel appointments in one tap, just like an app.</p>
      </div>
      <button class="btn gold" data-act="install">Install the app</button>
    </div>
  </section>`;
};

views.services = () => `
  <section class="band page-head">
    <div class="wrap"><h1>Services & prices</h1><p class="lede">Prices include the style itself. Add-ons are optional: some have a set price and some are priced at your appointment, depending on your hair.</p>
    <nav class="chips scroll" aria-label="Categories">${CATEGORIES.map((c) => `<a class="chip" href="#services" data-act="jump" data-to="cat-${c.id}">${esc(c.name)}</a>`).join('')}</nav></div>
  </section>
  <div class="wrap section">
  ${CATEGORIES.map((c) => `
    <section class="svc-cat" id="cat-${c.id}">
      <div class="sec-head"><div><h2>${esc(c.name)}</h2><p class="muted">${esc(c.blurb)}</p></div><button class="more link" data-act="gallery-cat" data-cat="${c.id}">See all ${esc(c.name.toLowerCase())} looks</button></div>
      <div class="svc-grid">
        ${SERVICES.filter((s) => s.cat === c.id).map(serviceCard).join('')}
      </div>
    </section>`).join('')}
  </div>`;

function serviceCard(s) {
  const g = GALLERY.find((x) => x.serviceId === s.id);
  return `
  <article class="svc">
    <button class="svc-img" data-act="examples" data-service="${s.id}" aria-label="See examples of ${esc(s.name)}">
      <img src="${img(g)}" alt="" loading="lazy"><span class="see">See examples</span>
    </button>
    <div class="svc-body">
      <div class="svc-top"><h3>${esc(s.name)}</h3><b class="price">${money(s.price)}</b></div>
      <p class="muted small">${fmtDur(s.duration)}</p>
      <p>${esc(s.desc)}</p>
      <details class="addons"><summary>Add-ons (${s.addons.length})</summary>
        <ul>${s.addons.map((a) => `<li><span>${esc(ADDONS[a].name)}</span><span class="${ADDONS[a].price == null ? 'tbc' : ''}">${ADDONS[a].price == null ? 'Priced at appointment' : '+' + money(ADDONS[a].price)}</span></li>`).join('')}</ul>
      </details>
      <div class="row">
        <button class="btn small" data-act="book-service" data-service="${s.id}">Book this</button>
        <button class="btn small ghost" data-act="examples" data-service="${s.id}">Examples</button>
      </div>
    </div>
  </article>`;
}

views.gallery = () => {
  const g = ui.gallery;
  const items = galleryItems();
  const cats = g.cat === 'all' ? CATEGORIES : CATEGORIES.filter((c) => c.id === g.cat);
  const svcChips = g.cat === 'all' ? '' : `
    <div class="chips sub">
      <button class="chip ${g.service === 'all' ? 'on' : ''}" data-act="gal-svc" data-service="all">All ${esc(catById(g.cat).name.toLowerCase())}</button>
      ${SERVICES.filter((s) => s.cat === g.cat).map((s) => `<button class="chip ${g.service === s.id ? 'on' : ''}" data-act="gal-svc" data-service="${s.id}">${esc(s.name)}</button>`).join('')}
    </div>`;
  return `
  <section class="band page-head">
    <div class="wrap"><h1>Gallery</h1><p class="lede">Every style has its own column. Filter by category or by a specific service, then tap a look to see it larger and book it.</p>
      <div class="chips" role="toolbar" aria-label="Filter by category">
        <button class="chip ${g.cat === 'all' ? 'on' : ''}" data-act="gal-cat" data-cat="all">All styles</button>
        ${CATEGORIES.map((c) => `<button class="chip ${g.cat === c.id ? 'on' : ''}" data-act="gal-cat" data-cat="${c.id}">${esc(c.name)} <small>${items.filter((i) => i.cat === c.id).length}</small></button>`).join('')}
      </div>
      ${svcChips}
    </div>
  </section>
  <div class="wrap section">
    <div class="gal-cols ${cats.length === 1 ? 'single' : ''}">
      ${cats.map((c) => {
        const list = items.filter((i) => i.cat === c.id && (g.service === 'all' || i.serviceId === g.service));
        return `<section class="gal-col">
          <header><h2>${esc(c.name)}</h2><span class="muted">${list.length} looks</span></header>
          <div class="gal-items">
            ${list.map((i) => `<button class="shot" data-act="lightbox" data-id="${i.id}"><img src="${img(i)}" alt="${esc(i.title)}" loading="lazy"><span>${esc(i.title)}${i.src ? ' <em>New</em>' : ''}</span></button>`).join('') || '<p class="muted">No looks yet.</p>'}
          </div>
        </section>`;
      }).join('')}
    </div>
  </div>`;
};

// ---------- calendar ----------
function calendar({ month, mode = 'client', duration = 60, selected }) {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const t0 = today();
  const canPrev = first > new Date(t0.getFullYear(), t0.getMonth(), 1);
  const bookings = mode === 'owner' ? S.allBookings() : [];
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<span class="day empty"></span>';
  for (let d = 1; d <= days; d++) {
    const date = ymd(new Date(month.getFullYear(), month.getMonth(), d));
    const isToday = date === ymd(t0);
    if (mode === 'owner') {
      const past = parseYmd(date) < t0;
      const closed = !HOURS[parseYmd(date).getDay()];
      const bl = S.blockedInfo(date);
      const n = bookings.filter((b) => b.date === date && b.status === 'confirmed').length;
      const p = bookings.filter((b) => b.date === date && b.status === 'pending').length;
      const na = past || closed || bl;
      cells += `<button class="day ${na ? 'na' : ''} ${bl ? 'blocked' : ''} ${isToday ? 'today' : ''}" ${past || closed ? 'disabled' : ''} data-act="owner-day" data-date="${date}" title="${esc(bl ? bl.reason : closed ? 'Closed' : past ? 'Past' : n + ' confirmed')}">
        <span>${d}</span>${!na && (n || p) ? `<i class="dots">${n ? `<b>${n}</b>` : ''}${p ? `<em>${p}</em>` : ''}</i>` : ''}</button>`;
    } else {
      const st = S.dayStatus(date, duration);
      cells += `<button class="day ${st.ok ? 'ok' : 'na'} ${selected === date ? 'sel' : ''} ${isToday ? 'today' : ''}" ${st.ok ? '' : 'disabled aria-disabled="true"'} data-act="pick-date" data-date="${date}" title="${esc(st.ok ? st.slots + ' times free' : st.why)}" aria-label="${esc(fmtDate(date))}: ${esc(st.ok ? 'available' : st.why)}"><span>${d}</span></button>`;
    }
  }
  return `
  <div class="cal">
    <div class="cal-head">
      <button class="icon" data-act="cal-prev" ${canPrev ? '' : 'disabled'} aria-label="Previous month">&#8249;</button>
      <b>${month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b>
      <button class="icon" data-act="cal-next" aria-label="Next month">&#8250;</button>
    </div>
    <div class="cal-grid">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => `<span class="dow">${w}</span>`).join('')}${cells}</div>
    <div class="legend">${mode === 'owner'
      ? '<span><i class="k ok"></i>Open</span><span><i class="k na"></i>Closed or blocked</span><span><i class="k b"></i>Confirmed</span><span><i class="k p"></i>Pending</span>'
      : '<span><i class="k ok"></i>Available</span><span><i class="k sel"></i>Selected</span><span><i class="k na"></i>Unavailable</span>'}</div>
  </div>`;
}

// ---------- booking ----------
views.book = () => {
  const u = S.currentUser();
  const b = ui.book;
  if (!u) {
    ui.next = 'book';
    return `<div class="wrap section narrow"><div class="card gate">
      <h1>Sign in to book</h1>
      <p class="lede">An account lets you track your requests, get confirmations by email and text, and cancel if plans change.</p>
      <div class="row"><a class="btn" href="#signup">Create an account</a><a class="btn ghost" href="#login">Log in</a></div>
    </div></div>`;
  }
  if (u.role === 'owner') {
    return `<div class="wrap section narrow"><div class="card gate"><h1>You're signed in as the studio</h1><p class="lede">Bookings are made by clients. Log out and sign in as a client to try the booking flow, or manage requests in the Studio.</p><div class="row"><a class="btn" href="#studio">Open Studio</a><button class="btn ghost" data-act="logout">Log out</button></div></div></div>`;
  }
  if (b.done) {
    const bk = S.bookingById(b.done);
    return `<div class="wrap section narrow"><div class="card done">
      <div class="tick" aria-hidden="true">&#10003;</div>
      <h1>Request sent</h1>
      <p class="lede">Thanks ${esc(u.name.split(' ')[0])}. Your booking <b>${esc(bk.ref)}</b> for ${esc(serviceById(bk.serviceId).name)} on ${esc(fmtDate(bk.date))} at ${fmtTime(bk.start)} is now <b>pending review</b>. We've emailed ${esc(u.email)} and texted ${esc(u.phone)} to let you know.</p>
      <div class="row center"><button class="btn" data-act="open-inbox">See the email and text</button><a class="btn ghost" href="#account">My bookings</a><button class="btn ghost" data-act="book-again">Book another</button></div>
    </div></div>`;
  }
  const svc = b.serviceId && serviceById(b.serviceId);
  const duration = svc ? S.durationFor(svc.id, b.addons) : 60;
  if (!b.month) b.month = new Date(today().getFullYear(), today().getMonth(), 1);
  const slots = svc && b.date ? S.slotsFor(b.date, duration) : [];
  const p = svc ? priceSummary({ serviceId: svc.id, addons: b.addons }) : null;
  const ready = svc && b.date && b.start != null;

  return `
  <section class="band page-head"><div class="wrap"><h1>Book an appointment</h1><p class="lede">Choose your service, then a date and time. Greyed-out dates are closed or fully booked for the length of your appointment.</p></div></section>
  <div class="wrap section book">
    <div class="book-steps">
      <section class="step">
        <h2><i>1</i>Service</h2>
        <label class="field"><span>Choose a service</span>
          <select id="svc-select" data-act="svc-select">
            <option value="">Select a service</option>
            ${CATEGORIES.map((c) => `<optgroup label="${esc(c.name)}">${SERVICES.filter((s) => s.cat === c.id).map((s) => `<option value="${s.id}" ${b.serviceId === s.id ? 'selected' : ''}>${esc(s.name)} · ${money(s.price)} · ${fmtDur(s.duration)}</option>`).join('')}</optgroup>`).join('')}
          </select>
        </label>
        ${svc ? `
        <div class="svc-pick">
          <img src="${img(GALLERY.find((g) => g.serviceId === svc.id))}" alt="">
          <div><b>${esc(svc.name)}</b><p class="muted small">${esc(svc.desc)}</p><button class="link" data-act="examples" data-service="${svc.id}">See examples of this style</button></div>
        </div>
        <fieldset class="addon-list"><legend>Add-ons <span class="muted">(optional)</span></legend>
          ${svc.addons.map((a) => `
            <label class="check">
              <input type="checkbox" id="addon-${a}" data-act="addon" value="${a}" ${b.addons.includes(a) ? 'checked' : ''}>
              <span class="grow">${esc(ADDONS[a].name)}${ADDONS[a].mins ? `<small class="muted"> · adds ${fmtDur(ADDONS[a].mins)}</small>` : ''}</span>
              <span class="${ADDONS[a].price == null ? 'tbc' : 'price'}">${ADDONS[a].price == null ? 'Priced at appointment' : '+' + money(ADDONS[a].price)}</span>
            </label>`).join('')}
        </fieldset>` : ''}
      </section>

      <section class="step ${svc ? '' : 'off'}">
        <h2><i>2</i>Date</h2>
        ${svc ? calendar({ month: b.month, duration, selected: b.date }) : '<p class="muted">Choose a service first so we can show days with enough time.</p>'}
      </section>

      <section class="step ${svc && b.date ? '' : 'off'}">
        <h2><i>3</i>Time</h2>
        ${svc && b.date ? (slots.length ? `<p class="muted small">${esc(fmtDate(b.date))} · appointment lasts about ${fmtDur(duration)}</p>
          <div class="slots">${slots.map((t) => `<button class="slot ${b.start === t ? 'sel' : ''}" data-act="pick-time" data-t="${t}">${fmtTime(t)}</button>`).join('')}</div>`
          : '<p class="muted">No times left on this day. Please choose another date.</p>') : '<p class="muted">Pick a date to see available times.</p>'}
      </section>

      <section class="step ${ready ? '' : 'off'}">
        <h2><i>4</i>Message the studio</h2>
        <label class="field"><span>Anything we should know? <small class="muted">Length, inspiration, allergies, accessibility needs</small></span>
          <textarea id="book-notes" rows="4" maxlength="600" placeholder="e.g. I'd like them waist length with gold cuffs" data-act="notes">${esc(b.notes)}</textarea>
        </label>
      </section>
    </div>

    <aside class="summary card">
      <h2>Your booking</h2>
      ${svc ? `
      <dl>
        <div><dt>Service</dt><dd>${esc(svc.name)}<b>${money(svc.price)}</b></dd></div>
        ${p.lines.map((l) => `<div><dt></dt><dd class="sub">${esc(l.name)}<span class="${l.price.startsWith('£') ? '' : 'tbc'}">${esc(l.price)}</span></dd></div>`).join('')}
        <div><dt>Date</dt><dd>${b.date ? esc(fmtDate(b.date)) : '<span class="muted">Not chosen</span>'}</dd></div>
        <div><dt>Time</dt><dd>${b.start != null ? `${fmtTime(b.start)} to ${fmtTime(b.start + duration)}` : '<span class="muted">Not chosen</span>'}</dd></div>
        <div><dt>Length</dt><dd>${fmtDur(duration)}</dd></div>
      </dl>
      <div class="total"><span>Estimated total</span><b>${money(p.total)}</b></div>
      ${p.onDay.length ? `<p class="small muted">Plus ${p.onDay.length} item${p.onDay.length > 1 ? 's' : ''} priced at your appointment.</p>` : ''}
      ` : '<p class="muted">Choose a service to start.</p>'}
      <button class="btn block gold" data-act="submit-booking" ${ready ? '' : 'disabled'}>Request booking</button>
      <p class="small muted">Nothing is charged now. ${esc(BRAND.owner)} reviews each request; you'll get an email and text when it's confirmed or declined.</p>
    </aside>
  </div>`;
};

// ---------- account ----------
views.account = () => {
  const u = S.currentUser();
  if (!u) { ui.next = 'account'; return views.login(); }
  if (u.role === 'owner') { location.hash = 'studio'; return ''; }
  const mine = S.bookingsFor(u.id).map((b) => ({ ...b, st: S.effectiveStatus(b) })).sort((a, b) => (a.date + pad(a.start)).localeCompare(b.date + pad(b.start)));
  const upcoming = mine.filter((b) => ['pending', 'confirmed'].includes(b.st));
  const other = mine.filter((b) => !['pending', 'confirmed'].includes(b.st)).reverse();
  const card = (b) => {
    const s = serviceById(b.serviceId);
    const p = priceSummary(b);
    return `<article class="bk card">
      <img src="${img(GALLERY.find((g) => g.serviceId === s.id))}" alt="">
      <div class="grow">
        <div class="bk-top">${pill(b.st)}<span class="muted small">${esc(b.ref)}</span></div>
        <h3>${esc(s.name)}</h3>
        <p>${esc(fmtDate(b.date))} · ${fmtTime(b.start)} to ${fmtTime(b.start + b.duration)}</p>
        <p class="muted small">${p.lines.length ? esc(p.lines.map((l) => l.name).join(', ')) + ' · ' : ''}Est. ${money(p.total)}${p.onDay.length ? ' + on-the-day items' : ''}</p>
        ${b.ownerNote ? `<p class="note">“${esc(b.ownerNote)}” <span class="muted">${esc(BRAND.owner)}</span></p>` : ''}
      </div>
      ${['pending', 'confirmed'].includes(b.st) ? `<button class="btn small ghost danger" data-act="cancel" data-id="${b.id}">Cancel</button>` : ''}
    </article>`;
  };
  return `
  <section class="band page-head"><div class="wrap acct-head">
    <div><h1>Hi, ${esc(u.name.split(' ')[0])}</h1><p class="lede">${esc(u.email)} · ${esc(u.phone)}</p></div>
    <div class="row"><a class="btn gold" href="#book">New booking</a><button class="btn ghost light" data-act="open-inbox" data-who="${u.id}">My emails & texts</button></div>
  </div></section>
  <div class="wrap section narrow">
    <h2>Upcoming</h2>
    ${upcoming.map(card).join('') || '<p class="muted">No upcoming appointments. <a href="#book">Book one</a>.</p>'}
    ${other.length ? `<h2 class="mt">History</h2>${other.map(card).join('')}` : ''}
  </div>`;
};

// ---------- auth ----------
views.login = () => `
  <div class="wrap section narrow auth">
    <form class="card" id="login-form" novalidate>
      <h1>Welcome back</h1>
      <p class="muted">Log in to book and manage your appointments.</p>
      <label class="field"><span>Email</span><input id="li-email" type="email" autocomplete="email" required></label>
      <label class="field"><span>Password</span><input id="li-pass" type="password" autocomplete="current-password" required></label>
      <p class="err" id="li-err" hidden></p>
      <button class="btn block" type="submit">Log in</button>
      <p class="small center">New here? <a href="#signup">Create an account</a></p>
    </form>
    <div class="card demo-note">
      <b>Demo accounts</b>
      <p class="small">Try both sides of the system. Each fills the form for you; the password for both is in the README.</p>
      <div class="row"><button class="btn small ghost" data-act="demo-login" data-who="client">Log in as a client</button><button class="btn small ghost" data-act="demo-login" data-who="owner">Log in as the studio owner</button></div>
    </div>
  </div>`;

views.signup = () => `
  <div class="wrap section narrow auth">
    <form class="card" id="signup-form" novalidate>
      <h1>Create your account</h1>
      <p class="muted">You'll need an account to book. We use your email and mobile number only for booking updates.</p>
      <label class="field"><span>Full name</span><input id="su-name" autocomplete="name" required minlength="2"></label>
      <label class="field"><span>Email</span><input id="su-email" type="email" autocomplete="email" required></label>
      <label class="field"><span>Mobile number</span><input id="su-phone" type="tel" autocomplete="tel" required placeholder="+44 7700 900000"></label>
      <label class="field"><span>Password <small class="muted">at least 8 characters</small></span><input id="su-pass" type="password" autocomplete="new-password" required minlength="8"></label>
      <label class="check"><input type="checkbox" id="su-consent" required><span>Send me booking confirmations and reminders by email and text.</span></label>
      <p class="err" id="su-err" hidden></p>
      <button class="btn block" type="submit">Create account</button>
      <p class="small center">Already have an account? <a href="#login">Log in</a></p>
    </form>
  </div>`;

// ---------- studio (owner) ----------
views.studio = () => {
  const u = S.currentUser();
  if (!u || u.role !== 'owner') {
    return `<div class="wrap section narrow"><div class="card gate"><h1>Studio access only</h1><p class="lede">This dashboard is for the salon owner. Log in with the owner demo account to confirm and decline bookings.</p><div class="row"><a class="btn" href="#login">Log in</a></div></div></div>`;
  }
  const st = ui.studio;
  const all = S.allBookings().map((b) => ({ ...b, st: S.effectiveStatus(b), user: S.userById(b.userId) }));
  const pending = all.filter((b) => b.st === 'pending').sort((a, b) => a.createdAt - b.createdAt);
  const upcoming = all.filter((b) => b.st === 'confirmed').sort((a, b) => (a.date + pad(a.start)).localeCompare(b.date + pad(b.start)));
  const wkEnd = ymd(addDays(today(), 7));
  const thisWeek = upcoming.filter((b) => b.date <= wkEnd);
  const revenue = upcoming.reduce((t, b) => t + priceSummary(b).total, 0);
  const tabs = [['requests', `Requests <b>${pending.length}</b>`], ['schedule', 'Schedule'], ['all', 'All bookings'], ['availability', 'Availability'], ['gallery', 'Gallery'], ];

  let body = '';
  if (st.tab === 'requests') {
    body = pending.length ? pending.map((b) => requestCard(b)).join('') : '<div class="empty-state"><h3>All caught up</h3><p class="muted">New booking requests will appear here.</p></div>';
  } else if (st.tab === 'schedule') {
    const byDay = {};
    upcoming.forEach((b) => (byDay[b.date] ||= []).push(b));
    body = Object.keys(byDay).map((d) => `
      <section class="day-group"><h3>${esc(fmtDate(d))}</h3>
        ${byDay[d].map((b) => `
          <div class="sched">
            <div class="time"><b>${fmtTime(b.start)}</b><span>${fmtTime(b.start + b.duration)}</span></div>
            <div class="grow"><b>${esc(b.user.name)}</b> · ${esc(serviceById(b.serviceId).name)}
              <div class="muted small">${esc(b.user.phone)} · ${esc(b.ref)}${b.reminderSent ? ' · reminder sent' : ''}</div></div>
            <div class="row">
              <button class="btn small ghost" data-act="msg" data-id="${b.id}">Message</button>
              <button class="btn small ghost" data-act="remind" data-id="${b.id}">Send reminder</button>
              <button class="btn small ghost danger" data-act="owner-cancel" data-id="${b.id}">Cancel</button>
            </div>
          </div>`).join('')}
      </section>`).join('') || '<p class="muted">No confirmed appointments yet.</p>';
  } else if (st.tab === 'all') {
    const q = st.q.toLowerCase();
    const list = all.filter((b) => (st.filter === 'all' || b.st === st.filter) && (!q || (b.user.name + b.ref + b.user.email).toLowerCase().includes(q)))
      .sort((a, b) => (b.date + pad(b.start)).localeCompare(a.date + pad(a.start)));
    body = `
      <div class="toolbar">
        <input id="studio-q" type="search" placeholder="Search name, email or reference" value="${esc(st.q)}" data-act="studio-q">
        <div class="chips">${['all', 'pending', 'confirmed', 'completed', 'declined', 'cancelled'].map((f) => `<button class="chip ${st.filter === f ? 'on' : ''}" data-act="studio-filter" data-f="${f}">${f === 'all' ? 'All' : STATUS[f]}</button>`).join('')}</div>
      </div>
      <div class="scroll"><table class="stack">
        <thead><tr><th>Ref</th><th>Client</th><th>Service</th><th>When</th><th>Status</th><th></th></tr></thead>
        <tbody>${list.map((b) => `<tr>
          <td>${esc(b.ref)}</td><td>${esc(b.user.name)}</td><td>${esc(serviceById(b.serviceId).name)}</td>
          <td>${esc(fmtShort(b.date))}, ${fmtTime(b.start)}</td><td>${pill(b.st)}</td>
          <td class="actions">${b.st === 'pending' ? `<button class="btn small" data-act="confirm" data-id="${b.id}">Confirm</button><button class="btn small ghost" data-act="decline" data-id="${b.id}">Decline</button>` : ''}
            <button class="btn small ghost" data-act="msg" data-id="${b.id}">Message</button></td></tr>`).join('')}</tbody>
      </table></div>`;
  } else if (st.tab === 'availability') {
    if (!st.month) st.month = new Date(today().getFullYear(), today().getMonth(), 1);
    body = `<div class="avail">
      ${calendar({ month: st.month, mode: 'owner' })}
      <div class="card">
        <h3>Opening hours</h3>
        <ul class="hours">${[2, 3, 4, 5, 6, 0, 1].map((d) => `<li><span>${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d]}</span><span>${HOURS[d] ? fmtTime(HOURS[d].open) + ' to ' + fmtTime(HOURS[d].close) : 'Closed'}</span></li>`).join('')}</ul>
        <h3>Blocked dates</h3>
        <p class="small muted">Tap an open date to block it (holiday, training, fully booked offline). Tap a blocked date to reopen it. Confirming a booking removes its time from the client calendar automatically.</p>
        <ul class="blocked">${S.blockedDates().sort((a, b) => a.date.localeCompare(b.date)).map((x) => `<li><span>${esc(fmtShort(x.date))} · ${esc(x.reason)}</span><button class="link" data-act="owner-day" data-date="${x.date}">Reopen</button></li>`).join('') || '<li class="muted">None</li>'}</ul>
      </div></div>`;
  } else if (st.tab === 'gallery') {
    body = `<div class="upload card">
      <h3>Add photos to the gallery</h3>
      <form id="upload-form" class="up-grid">
        <label class="field"><span>Photos</span><input id="up-files" type="file" accept="image/*" multiple required></label>
        <label class="field"><span>Service</span><select id="up-svc">${CATEGORIES.map((c) => `<optgroup label="${esc(c.name)}">${SERVICES.filter((s) => s.cat === c.id).map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>
        <label class="field"><span>Caption <small class="muted">optional</small></span><input id="up-title" maxlength="60" placeholder="e.g. Waist-length knotless with cuffs"></label>
        <button class="btn" type="submit">Upload</button>
      </form>
      <p class="small muted">Photos are resized and saved in this browser for the demo. They appear in the right gallery column straight away.</p>
    </div>
    <div class="up-list">${S.uploads().map((x) => `<figure><img src="${x.src}" alt=""><figcaption>${esc(x.title)}<button class="link danger" data-act="rm-upload" data-id="${x.id}">Remove</button></figcaption></figure>`).join('') || '<p class="muted">No uploads yet. The gallery currently shows the built-in illustrations.</p>'}</div>`;
  }

  return `
  <section class="band page-head"><div class="wrap">
    <div class="acct-head"><div><h1>Studio</h1><p class="lede">Review requests, manage your diary and message clients by email and text.</p></div>
    <div class="row"><button class="btn ghost light small" data-act="run-reminders">Run reminder check</button><button class="btn ghost light small" data-act="reset">Reset demo data</button></div></div>
    <div class="kpis">
      <div><b>${pending.length}</b><span>awaiting review</span></div>
      <div><b>${thisWeek.length}</b><span>confirmed in the next 7 days</span></div>
      <div><b>${money(revenue)}</b><span>booked revenue (estimated)</span></div>
      <div><b>${S.messages().length}</b><span>emails and texts sent</span></div>
    </div>
  </div></section>
  <div class="wrap section">
    <nav class="tabs scroll" role="tablist">${tabs.map(([id, l]) => `<button role="tab" aria-selected="${st.tab === id}" class="tab ${st.tab === id ? 'on' : ''}" data-act="studio-tab" data-tab="${id}">${l}</button>`).join('')}</nav>
    <div class="studio-body">${body}</div>
  </div>`;
};

function requestCard(b) {
  const s = serviceById(b.serviceId);
  const p = priceSummary(b);
  const clash = S.conflictsFor(b);
  return `<article class="req card ${clash ? 'clash' : ''}">
    <img src="${img(GALLERY.find((g) => g.serviceId === s.id))}" alt="">
    <div class="grow">
      <div class="bk-top">${pill('pending')}<span class="muted small">${esc(b.ref)} · requested ${esc(fmtStamp(b.createdAt))}</span></div>
      <h3>${esc(b.user.name)} <span class="muted">· ${esc(s.name)}</span></h3>
      <p><b>${esc(fmtDate(b.date))}</b>, ${fmtTime(b.start)} to ${fmtTime(b.start + b.duration)} (${fmtDur(b.duration)})</p>
      <p class="small">${p.lines.length ? p.lines.map((l) => `${esc(l.name)} <span class="muted">(${esc(l.price)})</span>`).join(' · ') : '<span class="muted">No add-ons</span>'}</p>
      <p class="small muted">${esc(b.user.email)} · ${esc(b.user.phone)} · Est. ${money(p.total)}</p>
      ${b.notes ? `<p class="note">“${esc(b.notes)}”</p>` : ''}
      ${clash ? '<p class="warn">This time overlaps an appointment you have already confirmed. Decline it or message the client to move it.</p>' : ''}
    </div>
    <div class="req-actions">
      <button class="btn small" data-act="confirm" data-id="${b.id}" ${clash ? 'disabled' : ''}>Confirm</button>
      <button class="btn small ghost" data-act="decline" data-id="${b.id}">Decline</button>
      <button class="btn small ghost" data-act="msg" data-id="${b.id}">Message</button>
    </div>
  </article>`;
}

// ---------- modals ----------
function decisionModal(kind, id) {
  const b = S.bookingById(id);
  const u = S.userById(b.userId);
  const s = serviceById(b.serviceId);
  const cfg = {
    confirm: { title: 'Confirm booking', btn: 'Confirm and notify', label: 'Add a personal message (optional)', chips: ['Can’t wait to see you!', 'Please arrive with hair washed and blow-dried.', 'Hair is included, no need to bring any.'] },
    decline: { title: 'Decline booking', btn: 'Decline and notify', label: 'Reason or alternative (sent to the client)', chips: ['Sorry, I’m fully booked that day. Could you try another date?', 'This style needs a longer slot. Please book an earlier start.', 'I’d like a quick consultation first. I’ll be in touch.'] },
    msg: { title: 'Message client', btn: 'Send email and text', label: 'Your message', chips: ['Running 15 minutes late, sorry!', 'Could you bring a photo of the look you’d like?', 'Please confirm you still need this slot.'] },
    'owner-cancel': { title: 'Cancel appointment', btn: 'Cancel and notify', label: 'Reason (sent to the client)', chips: ['I’m unwell and have to cancel. I’m so sorry.', 'Emergency closure today. Please rebook at no extra cost.'] },
  }[kind];
  modal(`
    <button class="x" data-act="close-modal" aria-label="Close">&times;</button>
    <h2>${cfg.title}</h2>
    <p class="muted">${esc(u.name)} · ${esc(s.name)} · ${esc(fmtShort(b.date))}, ${fmtTime(b.start)}</p>
    <label class="field"><span>${cfg.label}</span><textarea id="m-text" rows="4" maxlength="400"></textarea></label>
    <div class="chips">${cfg.chips.map((c) => `<button class="chip" type="button" data-act="fill-msg" data-text="${esc(c)}">${esc(c)}</button>`).join('')}</div>
    <p class="small muted">Sends a professional email to ${esc(u.email)} and a text to ${esc(u.phone)}.</p>
    <p class="err" id="m-err" hidden></p>
    <div class="row end"><button class="btn ghost" data-act="close-modal">Back</button><button class="btn ${kind === 'decline' || kind === 'owner-cancel' ? 'danger-fill' : ''}" data-act="do-${kind}" data-id="${id}">${cfg.btn}</button></div>`);
}

function examplesModal(serviceId) {
  const s = serviceById(serviceId);
  const items = galleryItems().filter((g) => g.serviceId === serviceId);
  modal(`
    <button class="x" data-act="close-modal" aria-label="Close">&times;</button>
    <h2>${esc(s.name)}</h2>
    <p class="muted">${money(s.price)} · ${fmtDur(s.duration)} · ${items.length} examples</p>
    <div class="ex-scroll" tabindex="0">${items.map((g) => `<img src="${img(g)}" alt="${esc(g.title)} example">`).join('')}</div>
    <div class="row end"><button class="btn ghost" data-act="gallery-cat" data-cat="${s.cat}" data-service="${s.id}">Open in gallery</button><button class="btn" data-act="book-service" data-service="${s.id}">Book this style</button></div>`);
}

function lightbox(id) {
  const items = galleryItems();
  const g = ui.gallery;
  const visible = route() === 'gallery' ? items.filter((i) => (g.cat === 'all' || i.cat === g.cat) && (g.service === 'all' || i.serviceId === g.service)) : items;
  let idx = visible.findIndex((i) => i.id === id);
  if (idx < 0) { idx = 0; }
  const it = visible[idx];
  const s = serviceById(it.serviceId);
  ui.lightbox = { list: visible.map((i) => i.id), idx };
  modal(`
    <div class="lb">
      <button class="x" data-act="close-modal" aria-label="Close">&times;</button>
      <figure><img src="${img(it)}" alt="${esc(it.title)}"></figure>
      <div class="lb-side">
        <span class="muted small">${esc(catById(it.cat).name)} · ${idx + 1} of ${visible.length}</span>
        <h2>${esc(it.title)}</h2>
        <p>${esc(s.desc)}</p>
        <p><b>${money(s.price)}</b> <span class="muted">· ${fmtDur(s.duration)}</span></p>
        <div class="row"><button class="btn" data-act="book-service" data-service="${s.id}">Book this look</button></div>
        <div class="row lb-nav"><button class="btn ghost small" data-act="lb-step" data-d="-1">&#8249; Previous</button><button class="btn ghost small" data-act="lb-step" data-d="1">Next &#8250;</button></div>
      </div>
    </div>`);
  $('.modal').classList.add('wide');
}

function cancelModal(id) {
  const b = S.bookingById(id);
  modal(`
    <button class="x" data-act="close-modal" aria-label="Close">&times;</button>
    <h2>Cancel this booking?</h2>
    <p>${esc(serviceById(b.serviceId).name)} on ${esc(fmtDate(b.date))} at ${fmtTime(b.start)} (${esc(b.ref)}).</p>
    <p class="small muted">The time will be released for other clients. Cancellations within 48 hours of the appointment may lose any deposit.</p>
    <div class="row end"><button class="btn ghost" data-act="close-modal">Keep booking</button><button class="btn danger-fill" data-act="do-cancel" data-id="${id}">Yes, cancel</button></div>`);
}

function installModal() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  modal(`
    <button class="x" data-act="close-modal" aria-label="Close">&times;</button>
    <h2>Install Book the Look</h2>
    ${standalone ? '<p>You are already using the installed app.</p>' : `
    <p class="muted">Add the studio to your home screen for one-tap booking. It opens full-screen like a regular app.</p>
    ${deferredInstall ? '<button class="btn block gold" data-act="do-install">Install now</button>' : ''}
    <div class="install-ways">
      <div class="${ios ? 'hl' : ''}"><b>iPhone and iPad</b><p class="small">Open this site in Safari, tap the Share button, then <b>Add to Home Screen</b>.</p></div>
      <div class="${!ios && /Android/.test(ua) ? 'hl' : ''}"><b>Android</b><p class="small">In Chrome, open the menu and tap <b>Install app</b> or <b>Add to Home screen</b>.</p></div>
      <div><b>Computer</b><p class="small">In Chrome or Edge, click the install icon at the right of the address bar.</p></div>
    </div>`}`);
}

// ---------- inbox ----------
function renderInbox() {
  const box = $('#inbox');
  if (box.hidden) return;
  const f = ui.inbox;
  const msgs = S.messages().filter((m) => (f.channel === 'all' || m.channel === f.channel) && (f.who === 'all' || m.userId === f.who));
  const people = [...new Map(S.messages().map((m) => [m.userId, m.toName])).entries()];
  $('#inbox-body').innerHTML = `
    <div class="inbox-tools">
      <div class="chips">${[['all', 'All'], ['email', 'Emails'], ['sms', 'Texts']].map(([k, l]) => `<button class="chip ${f.channel === k ? 'on' : ''}" data-act="ib-ch" data-ch="${k}">${l}</button>`).join('')}</div>
      <select id="ib-who" data-act="ib-who" aria-label="Recipient"><option value="all">Everyone</option>${people.map(([id, n]) => `<option value="${id}" ${f.who === id ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    </div>
    ${msgs.map((m) => m.channel === 'sms' ? `
      <article class="msg sms"><header><span class="tag">Text</span><b>${esc(m.toName)}</b><span class="muted small">${esc(m.to)} · ${esc(fmtStamp(m.at))}</span></header>
        <div class="bubble">${esc(m.text)}</div></article>` : `
      <article class="msg email ${f.open === m.id ? 'open' : ''}">
        <button class="msg-head" data-act="ib-open" data-id="${m.id}"><span class="tag">Email</span><b>${esc(m.toName)}</b><span class="muted small">${esc(m.to)} · ${esc(fmtStamp(m.at))}</span><span class="subj">${esc(m.subject)}</span></button>
        ${f.open === m.id ? `<div class="email-render">${m.html}</div>` : ''}
      </article>`).join('') || '<p class="muted pad">Nothing here yet. Make a booking and the confirmation email and text will appear here.</p>'}`;
}
function openInbox(who) {
  const box = $('#inbox');
  box.hidden = false;
  if (who) ui.inbox.who = who;
  document.body.classList.add('inbox-open');
  renderInbox();
  S.markAllRead();
}

// ---------- render ----------
function render() {
  const r = route();
  renderHeader();
  app.innerHTML = views[r]();
  document.title = r === 'home' ? `${BRAND.name}: braids, cornrows & natural hair` : `${r[0].toUpperCase() + r.slice(1)} · ${BRAND.name}`;
  $('#nav').classList.remove('open');
  // Label table cells so rows stack readably on phones.
  app.querySelectorAll('table.stack').forEach((t) => {
    const heads = [...t.rows[0].cells].map((c) => c.textContent);
    t.querySelectorAll('tbody td').forEach((td) => { td.dataset.l = heads[td.cellIndex] || ''; });
  });
  renderInbox();
}
function rerenderKeepScroll() { const y = scrollY; render(); scrollTo(0, y); }

// ---------- events ----------
let deferredInstall = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; });

const actions = {
  'close-modal': closeModal,
  logout() { S.logOut(); ui.book.done = null; toast('You have been logged out.'); go('home'); },
  install: installModal,
  async 'do-install'() { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; closeModal(); },
  menu() { $('#nav').classList.toggle('open'); },
  jump(el) { document.getElementById(el.dataset.to)?.scrollIntoView({ behavior: 'smooth' }); },
  'gallery-cat'(el, e) { e.preventDefault(); ui.gallery = { cat: el.dataset.cat, service: el.dataset.service || 'all' }; closeModal(); go('gallery'); scrollTo(0, 0); },
  'gal-cat'(el) { ui.gallery = { cat: el.dataset.cat, service: 'all' }; rerenderKeepScroll(); },
  'gal-svc'(el) { ui.gallery.service = el.dataset.service; rerenderKeepScroll(); },
  lightbox(el) { lightbox(el.dataset.id); },
  'lb-step'(el) {
    const lb = ui.lightbox; if (!lb) return;
    const n = (lb.idx + Number(el.dataset.d) + lb.list.length) % lb.list.length;
    lightbox(lb.list[n]);
  },
  examples(el) { examplesModal(el.dataset.service); },
  'book-service'(el) {
    Object.assign(ui.book, { serviceId: el.dataset.service, addons: [], date: null, start: null, done: null });
    closeModal(); go('book'); scrollTo(0, 0);
  },
  'pick-date'(el) { ui.book.date = el.dataset.date; ui.book.start = null; rerenderKeepScroll(); },
  'pick-time'(el) { ui.book.start = Number(el.dataset.t); rerenderKeepScroll(); },
  'cal-prev'() { shiftMonth(-1); },
  'cal-next'() { shiftMonth(1); },
  'submit-booking'(el) {
    const b = ui.book;
    try {
      const bk = S.createBooking(S.currentUser(), { serviceId: b.serviceId, addons: b.addons, date: b.date, start: b.start, notes: $('#book-notes')?.value || b.notes });
      Object.assign(ui.book, { serviceId: null, addons: [], date: null, start: null, notes: '', done: bk.id });
      render(); scrollTo(0, 0);
    } catch (err) { toast(err.message); ui.book.start = null; rerenderKeepScroll(); }
  },
  'book-again'() { ui.book.done = null; render(); },
  cancel(el) { cancelModal(el.dataset.id); },
  'do-cancel'(el) { S.cancelBooking(el.dataset.id); closeModal(); toast('Booking cancelled. A confirmation email and text are on their way.'); },
  'open-inbox'(el) { openInbox(el.dataset.who); },
  'close-inbox'() { $('#inbox').hidden = true; document.body.classList.remove('inbox-open'); },
  'ib-ch'(el) { ui.inbox.channel = el.dataset.ch; renderInbox(); },
  'ib-open'(el) { ui.inbox.open = ui.inbox.open === el.dataset.id ? null : el.dataset.id; renderInbox(); },
  'demo-login'(el) {
    const owner = el.dataset.who === 'owner';
    try {
      S.logIn(owner ? BRAND.email : 'amara@example.com', 'demo1234');
      toast(owner ? `Logged in as ${BRAND.owner}, the studio owner.` : 'Logged in as Amara, a client.');
      go(ui.next && !owner ? ui.next : owner ? 'studio' : 'account');
      ui.next = null;
    } catch (err) { toast(err.message); }
  },
  'studio-tab'(el) { ui.studio.tab = el.dataset.tab; render(); },
  'studio-filter'(el) { ui.studio.filter = el.dataset.f; render(); },
  confirm(el) { decisionModal('confirm', el.dataset.id); },
  decline(el) { decisionModal('decline', el.dataset.id); },
  msg(el) { decisionModal('msg', el.dataset.id); },
  'owner-cancel'(el) { decisionModal('owner-cancel', el.dataset.id); },
  'fill-msg'(el) { const t = $('#m-text'); t.value = el.dataset.text; t.focus(); },
  'do-confirm'(el) {
    try { S.confirmBooking(el.dataset.id, $('#m-text').value.trim()); closeModal(); toast('Confirmed. The client has been emailed and texted, and the time is now blocked.'); }
    catch (err) { const e = $('#m-err'); e.textContent = err.message; e.hidden = false; }
  },
  'do-decline'(el) { S.declineBooking(el.dataset.id, $('#m-text').value.trim()); closeModal(); toast('Declined. The client has been emailed and texted.'); },
  'do-msg'(el) {
    const text = $('#m-text').value.trim();
    if (!text) { const e = $('#m-err'); e.textContent = 'Write a message first.'; e.hidden = false; return; }
    S.messageClient(el.dataset.id, text); closeModal(); toast('Message sent by email and text.');
  },
  'do-owner-cancel'(el) { S.cancelBooking(el.dataset.id, { byOwner: true, note: $('#m-text').value.trim() }); closeModal(); toast('Appointment cancelled and the client notified.'); },
  remind(el) { S.sendReminderNow(el.dataset.id); toast('Reminder email and text sent.'); },
  'run-reminders'() { const n = S.runReminderJob(); toast(n ? `${n} reminder${n > 1 ? 's' : ''} sent for tomorrow's appointments.` : 'No reminders due: every appointment tomorrow has already been reminded.'); },
  'owner-day'(el) {
    const d = el.dataset.date;
    if (S.blockedInfo(d)) { S.toggleBlocked(d); toast(`${fmtShort(d)} reopened for bookings.`); return; }
    const n = S.allBookings().filter((b) => b.date === d && b.status === 'confirmed').length;
    modal(`
      <button class="x" data-act="close-modal" aria-label="Close">&times;</button>
      <h2>Block ${esc(fmtDate(d))}?</h2>
      <p class="muted">Clients will see this date greyed out and won't be able to book it.${n ? ` You already have ${n} confirmed appointment${n > 1 ? 's' : ''} that day; they stay booked.` : ''}</p>
      <label class="field"><span>Reason (only you see this)</span><input id="bl-reason" value="Studio closed"></label>
      <div class="row end"><button class="btn ghost" data-act="close-modal">Back</button><button class="btn" data-act="do-block" data-date="${d}">Block date</button></div>`);
  },
  'do-block'(el) { S.toggleBlocked(el.dataset.date, $('#bl-reason').value.trim() || 'Studio closed'); closeModal(); toast('Date blocked.'); },
  'rm-upload'(el) { S.removeUpload(el.dataset.id); },
  reset() {
    modal(`<button class="x" data-act="close-modal" aria-label="Close">&times;</button><h2>Reset the demo?</h2><p class="muted">This restores the sample bookings, clears the demo inbox and uploads, and logs you out.</p><div class="row end"><button class="btn ghost" data-act="close-modal">Back</button><button class="btn danger-fill" data-act="do-reset">Reset</button></div>`);
  },
  'do-reset'() { S.resetDemo(); closeModal(); Object.assign(ui.book, { serviceId: null, addons: [], date: null, start: null, notes: '', done: null }); toast('Demo data reset.'); go('home'); },
};

function shiftMonth(d) {
  const key = route() === 'studio' ? ui.studio : ui.book;
  key.month = new Date(key.month.getFullYear(), key.month.getMonth() + d, 1);
  rerenderKeepScroll();
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'button') || el.tagName === 'TEXTAREA') return;
  const fn = actions[el.dataset.act];
  if (fn) fn(el, e);
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.id === 'svc-select') { Object.assign(ui.book, { serviceId: el.value || null, addons: [], date: null, start: null }); rerenderKeepScroll(); }
  if (el.dataset.act === 'addon') {
    const set = new Set(ui.book.addons);
    el.checked ? set.add(el.value) : set.delete(el.value);
    ui.book.addons = [...set];
    // A longer appointment may no longer fit the chosen time.
    if (ui.book.date && ui.book.start != null && !S.slotsFor(ui.book.date, S.durationFor(ui.book.serviceId, ui.book.addons)).includes(ui.book.start)) {
      ui.book.start = null; toast('Your add-ons make the appointment longer, so please pick a time again.');
    }
    rerenderKeepScroll();
  }
  if (el.id === 'ib-who') { ui.inbox.who = el.value; renderInbox(); }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'book-notes') ui.book.notes = e.target.value;
  if (e.target.id === 'studio-q') {
    ui.studio.q = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const q = $('#studio-q'); q.focus(); q.setSelectionRange(pos, pos);
  }
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.id === 'login-form') {
    const err = $('#li-err');
    try {
      const u = S.logIn($('#li-email').value, $('#li-pass').value);
      toast(`Welcome back, ${u.name.split(' ')[0]}.`);
      go(u.role === 'owner' ? 'studio' : ui.next || 'account'); ui.next = null;
    } catch (x) { err.textContent = x.message; err.hidden = false; }
  }
  if (f.id === 'signup-form') {
    const err = $('#su-err');
    const v = { name: $('#su-name').value, email: $('#su-email').value, phone: $('#su-phone').value, password: $('#su-pass').value };
    const problem =
      v.name.trim().length < 2 ? 'Please enter your full name.' :
      !/^\S+@\S+\.\S+$/.test(v.email.trim()) ? 'Please enter a valid email address.' :
      v.phone.replace(/\D/g, '').length < 10 ? 'Please enter a valid mobile number so we can text you updates.' :
      v.password.length < 8 ? 'Your password needs at least 8 characters.' :
      !$('#su-consent').checked ? 'Please agree to receive booking updates. We need them to confirm your appointment.' : '';
    if (problem) { err.textContent = problem; err.hidden = false; return; }
    try {
      S.signUp(v);
      toast('Account created. You can book now.');
      go(ui.next || 'book'); ui.next = null;
    } catch (x) { err.textContent = x.message; err.hidden = false; }
  }
  if (f.id === 'upload-form') {
    const files = [...$('#up-files').files];
    const svc = serviceById($('#up-svc').value);
    const title = $('#up-title').value.trim() || svc.name.replace(/,.*$/, '');
    for (const file of files) {
      try { S.addUpload({ src: await shrink(file), cat: svc.cat, serviceId: svc.id, title }); }
      catch { toast(`Couldn't read ${file.name}.`); }
    }
    toast(`${files.length} photo${files.length > 1 ? 's' : ''} added to ${catById(svc.cat).name}.`);
  }
});

function shrink(file, max = 900) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(im.src);
      res(c.toDataURL('image/jpeg', 0.8));
    };
    im.onerror = rej;
    im.src = URL.createObjectURL(file);
  });
}

addEventListener('keydown', (e) => {
  if ($('#modal-root').hidden) return;
  if (e.key === 'Escape') closeModal();
  if (ui.lightbox && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) actions['lb-step']({ dataset: { d: e.key === 'ArrowRight' ? 1 : -1 } });
});

// ---------- boot ----------
function start(saved) {
  S.init();
  if (saved?.book) Object.assign(ui.book, saved.book, { month: saved.book.month ? new Date(saved.book.month) : null });
  if (saved?.gallery) ui.gallery = saved.gallery;
  S.onChange(() => {
    if (!$('#modal-root').hidden) { dirty = true; return renderHeader(); }
    rerenderKeepScroll();
  });
  addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
  render();
  setInterval(() => S.runReminderJob(), 60000);
  window.claude?.hot?.snapshot?.(() => ({ book: { ...ui.book, month: ui.book.month?.toISOString() ?? null }, gallery: ui.gallery }));
}
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});

// Offline support and installability when served from a normal web host.
if ('serviceWorker' in navigator && window.top === window && /^(https:|http:\/\/(localhost|127\.0\.0\.1))/.test(location.href)) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
