// Takes the README screenshots from the local dev server.
//
//   npm run dev            (in another terminal)
//   npm run screenshots
//
// 1. Clears the LOCAL database's bookings and customers, then creates realistic
//    demo bookings through the real API (sign-ups, requests, owner decisions).
// 2. Drives headless Edge/Chrome over the DevTools protocol and saves images
//    to docs/screenshots/.
//
// Needs the local admin login in .dev.vars (npm run admin:password -- --local).
// Set BROWSER_PATH to use a different Chrome or Edge.

import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SITE = 'http://localhost:5173';
const OUT = 'docs/screenshots';
const PORT = 9335;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- local admin login (read from .dev.vars, never printed) ----------
const devVars = readFileSync('.dev.vars', 'utf8');
const ADMIN = devVars.match(/Local test login: (\S+) \/ (\S+)/);
if (!ADMIN) throw new Error('No "# Local test login: email / password" line in .dev.vars. Run: npm run admin:password -- --local');
const [, adminEmail, adminPassword] = ADMIN;

// ---------- 1. reset the local demo data ----------
console.log('Resetting local demo data…');
execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'bookthelook-db', '--local', '--command',
  'DELETE FROM messages; DELETE FROM booking_addons; DELETE FROM booking_slots; DELETE FROM bookings; DELETE FROM customers; DELETE FROM help_usage; DELETE FROM login_attempts;'],
  { stdio: 'ignore' });

// ---------- 2. browser over the DevTools protocol ----------
const browserPath = process.env.BROWSER_PATH ?? [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find(existsSync);
if (!browserPath) throw new Error('No Chrome or Edge found. Set BROWSER_PATH.');

const profile = mkdtempSync(join(tmpdir(), 'btl-shots-'));
const browser = spawn(browserPath, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });

let ws, nextId = 1;
const pending = new Map();
const events = [];
async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const page = pages.find((p) => p.type === 'page');
      if (page) { ws = new WebSocket(page.webSocketDebuggerUrl); break; }
    } catch { /* browser still starting */ }
    await sleep(200);
  }
  if (!ws) throw new Error('Could not connect to the browser');
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else if (m.method) events.push(m.method);
  });
}
const cdp = (method, params = {}) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
  ws.send(JSON.stringify({ id, method, params }));
});

/** Runs code in the page (it can use await) and returns its result. */
async function run(code) {
  const r = await cdp('Runtime.evaluate', { expression: `(async () => { ${code} })()`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}

async function viewport(kind) {
  const mobile = kind === 'mobile';
  await cdp('Emulation.setDeviceMetricsOverride', mobile
    ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }
    : { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
}

async function go(path, wait = 1500) {
  events.length = 0;
  await cdp('Page.navigate', { url: SITE + path });
  for (let i = 0; i < 100 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
  await sleep(wait);
}

async function shot(name) {
  const { data } = await cdp('Page.captureScreenshot', { format: 'webp', quality: 90 });
  writeFileSync(join(OUT, `${name}.webp`), Buffer.from(data, 'base64'));
  console.log(`  saved ${OUT}/${name}.webp`);
}

// Helpers injected into the page for clicking and typing like a person would.
const HELPERS = `
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const api = async (path, body, method = body ? 'POST' : 'GET') => {
    const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(path + ': ' + r.status + ' ' + (j.error ?? ''));
    return j;
  };
  const type = (el, value) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const waitFor = async (fn, what) => { for (let i = 0; i < 60; i++) { const v = fn(); if (v) return v; await wait(150); } throw new Error('Timed out waiting for ' + what); };
  const byText = (sel, text) => [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().startsWith(text));
`;

// ---------- 3. demo data, created through the real API ----------
const people = [
  { name: 'Amara Okafor', phone: '07700 900101', service: 'knotless-medium', addons: ['hair', 'beads'], notes: "Mid-back length please. I'll bring my own gold cuffs.", day: 3, then: 'pending' },
  { name: 'Leah Mensah', phone: '07700 900102', service: 'straight-backs', addons: ['design'], notes: 'Zig-zag parting if possible!', day: 2, then: 'pending' },
  { name: 'Jade Thompson', phone: '07700 900103', service: 'senegalese', addons: ['hair', 'length'], notes: '', day: 4, then: 'confirm', note: 'Looking forward to it! Please come with your hair stretched.' },
  { name: 'Tolu Adeyemi', phone: '07700 900104', service: 'retwist', addons: ['wash'], notes: '', day: 2, then: 'confirm' },
  { name: 'Kemi Johnson', phone: '07700 900105', service: 'silk-press', addons: ['trim'], notes: 'First time getting a silk press, my hair is 4C.', day: 5, then: 'confirm' },
  { name: 'Nadia Brown', phone: '07700 900106', service: 'faux-locs', addons: ['hair'], notes: '', day: 6, then: 'decline', note: 'Sorry, that day is fully booked for long styles. Could you try the following week?' },
];

mkdirSync(OUT, { recursive: true });
try {
  await connect();
  await cdp('Page.enable');
  await viewport('desktop');
  await go('/', 500);

  console.log('Creating demo bookings…');
  const made = await run(`${HELPERS}
    const people = ${JSON.stringify(people)};
    const made = [];
    for (const p of people) {
      await api('/account/logout', {});
      const email = p.name.toLowerCase().replace(/\\s+/g, '.') + '@example.com';
      await api('/account/signup', { name: p.name, email, phone: p.phone, password: '${randomBytes(12).toString('base64url')}' });
      // The p.day-th bookable date from today, first free time.
      const months = [new Date().toISOString().slice(0, 7)];
      const d2 = new Date(); d2.setUTCDate(1); d2.setUTCMonth(d2.getUTCMonth() + 1); months.push(d2.toISOString().slice(0, 7));
      let days = [];
      for (const m of months) days = days.concat((await api('/availability?serviceId=' + p.service + '&month=' + m + '&addons=' + p.addons.join(','))).days.filter((d) => d.available));
      const date = days[p.day].date;
      const slots = (await api('/availability/' + date + '?serviceId=' + p.service + '&addons=' + p.addons.join(','))).slots;
      const b = await api('/bookings', { serviceId: p.service, date, startMin: slots[Math.min(2, slots.length - 1)], addonIds: p.addons, notes: p.notes });
      made.push({ id: b.id, then: p.then, note: p.note ?? '' });
    }
    return made;`);

  // The owner reviews some requests.
  await run(`${HELPERS}
    await api('/admin/login', { email: ${JSON.stringify(adminEmail)}, password: ${JSON.stringify(adminPassword)} });
    for (const b of ${JSON.stringify(made)}) if (b.then !== 'pending') await api('/admin/bookings/' + b.id + '/' + b.then, { note: b.note });
    const kemi = ${JSON.stringify(made[4].id)};
    await api('/admin/bookings/' + kemi + '/message', { channels: ['email', 'sms'], subject: 'Before your silk press', body: 'Hi Kemi, please come with your hair washed and unbraided. A silk press on 4C hair takes a little longer, so allow 2 and a half hours. See you soon!' });
    return true;`);

  // ---------- 4. screenshots ----------
  console.log('Desktop screenshots…');
  await go('/');
  await shot('home');
  await go('/gallery');
  await run(`window.scrollTo(0, 420)`); await sleep(800);
  await shot('gallery');

  await go('/book?service=knotless-small', 2000);
  await run(`${HELPERS}
    (await waitFor(() => document.getElementById('addon-hair'), 'add-ons')).click(); document.getElementById('addon-boho').click();
    // Next month, so the calendar shows plenty of open days.
    (await waitFor(() => document.querySelector('[aria-label="Next month"]'), 'next month')).click();
    await wait(400);
    const days = await waitFor(() => { const d = document.querySelectorAll('.day.ok'); return d.length ? d : null; }, 'open days');
    days[Math.min(6, days.length - 1)].click();
    (await waitFor(() => document.querySelectorAll('.slot')[1], 'time slots')).click(); await wait(300);
    type(document.getElementById('notes'), 'Bum length if possible, and a few gold cuffs.');
    document.querySelector('.step:nth-child(2)').scrollIntoView(); window.scrollBy(0, -90);`);
  await sleep(500);
  await shot('booking');

  await go('/admin', 2000);
  await shot('dashboard-requests');
  await run(`${HELPERS} byText('.tab', 'Messages').click();`); await sleep(1200);
  await run(`${HELPERS} document.querySelectorAll('.out-row')[0].click(); await wait(1200); window.scrollTo(0, 380);`); await sleep(800);
  await shot('dashboard-messages');
  await run(`${HELPERS} byText('.tab', 'Availability').click();`); await sleep(1200);
  await run(`window.scrollTo(0, 380)`); await sleep(500);
  await shot('dashboard-availability');

  // Jade's booking page: confirmed, with her emails and texts.
  await go(`/booking/${made[2].id}`, 2000);
  await run(`${HELPERS} document.querySelector('.inbox').scrollIntoView(); (byText('.mail-head', 'Confirmed') ?? document.querySelector('.mail-head')).click(); await wait(1000); document.querySelector('.inbox').scrollIntoView(); window.scrollBy(0, -80);`);
  await sleep(800);
  await shot('customer-inbox');

  console.log('Mobile screenshots…');
  await viewport('mobile');
  // Signed in as Nadia (the last sign-up): My bookings.
  await go('/account', 2000);
  await shot('mobile-my-bookings');
  await go('/book?service=feed-in', 2000);
  await run(`${HELPERS} document.querySelector('.step:nth-child(2)').scrollIntoView(); window.scrollBy(0, -70);`); await sleep(600);
  await shot('mobile-calendar');
  await go('/', 1500);
  await run(`${HELPERS}
    document.querySelector('.help-fab').click(); await wait(400);
    byText('.hchip', 'Do I need to pay a deposit').click(); await wait(400);
    type(document.getElementById('help-q'), 'Which twist style is cheapest, and how long does it take?');
    document.querySelector('.help-form').requestSubmit();
    await wait(500);
    for (let i = 0; i < 160 && document.querySelector('.typing'); i++) await wait(250);
    if (!document.querySelector('.hm.ai')) throw new Error('The AI answer did not arrive');
    await wait(500);`);
  await shot('mobile-help');

  console.log('Done.');
} finally {
  ws?.close();
  browser.kill();
  await sleep(1500);
  // The browser can hold its profile folder for a moment after closing; it's only a temp folder.
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* left for the OS to clean */ }
}
