import { fmtDuration, fmtPrice, fmtTime } from '../../shared/time';
import type { AdminBooking, MessageKind } from '../../shared/types';

// Email and text wording for every message the studio sends.
// Pure functions (no database, no network), so they're easy to test.

export const STUDIO = {
  name: 'Book the Look',
  owner: 'Zuri',
  address: 'Studio 4, 21 Mercer Yard, London E8',
  phone: '+44 7700 900000',
};

export type Email = { subject: string; html: string; text: string };
export type Composed = { email?: Email; sms?: string };

/** Escapes text before it goes into HTML, so customer input can't inject markup. */
export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const longDate = (d: string) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortDate = (d: string) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

const C = { ink: '#2a1420', gold: '#b8873a', muted: '#7a6670', line: '#eadfe3', bg: '#f6eff2' };
const first = (b: AdminBooking) => b.name.trim().split(/\s+/)[0];
const when = (b: AdminBooking) => `${shortDate(b.date)} at ${fmtTime(b.startMin)}`;

function details(b: AdminBooking) {
  const row = (k: string, v: string) =>
    `<tr><td style="padding:9px 0;color:${C.muted};font-size:13px;width:38%;border-bottom:1px solid ${C.line}">${k}</td><td style="padding:9px 0;font-size:14px;border-bottom:1px solid ${C.line}">${v}</td></tr>`;
  const addons = b.addons.length
    ? b.addons.map((a) => `${esc(a.name)} <span style="color:${C.muted}">(${a.pricePence == null ? 'priced at appointment' : fmtPrice(a.pricePence)})</span>`).join('<br>')
    : 'None';
  const html = `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:18px 0">
    ${row('Reference', `<b>${esc(b.ref)}</b>`)}
    ${row('Service', esc(b.serviceName))}
    ${row('Add-ons', addons)}
    ${row('Date', esc(longDate(b.date)))}
    ${row('Time', `${fmtTime(b.startMin)} to ${fmtTime(b.startMin + b.durationMin)} <span style="color:${C.muted}">(${fmtDuration(b.durationMin)})</span>`)}
    ${row('Estimated total', `<b>${fmtPrice(b.pricePence)}</b>${b.hasTbc ? ` <span style="color:${C.muted}">+ items priced at appointment</span>` : ''}`)}
  </table>`;
  const text = [
    `Reference: ${b.ref}`,
    `Service: ${b.serviceName}`,
    b.addons.length ? `Add-ons: ${b.addons.map((a) => a.name).join(', ')}` : '',
    `Date: ${longDate(b.date)}`,
    `Time: ${fmtTime(b.startMin)} to ${fmtTime(b.startMin + b.durationMin)} (${fmtDuration(b.durationMin)})`,
    `Estimated total: ${fmtPrice(b.pricePence)}${b.hasTbc ? ' + items priced at appointment' : ''}`,
  ].filter(Boolean).join('\n');
  return { html, text };
}

type Layout = {
  title: string; intro: string; status?: string; statusColor?: string;
  note?: string; noteLabel?: string; withDetails?: boolean; link: string; cta?: string;
};

function layout(b: AdminBooking, o: Layout): { html: string; text: string } {
  const d = details(b);
  const note = o.note?.trim();
  const html = `<!doctype html><html><body style="margin:0"><div style="background:${C.bg};padding:28px 12px;font-family:Helvetica,Arial,sans-serif;color:${C.ink}">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid ${C.line}">
    <tr><td style="background:${C.ink};padding:22px 32px;color:#fff">
      <div style="font-family:Georgia,serif;font-size:22px">${STUDIO.name}</div>
      <div style="font-size:12px;color:#d9c3cc;margin-top:2px">Braids, cornrows &amp; natural hair studio</div>
    </td></tr>
    <tr><td style="padding:30px 32px 8px">
      ${o.status ? `<div style="display:inline-block;background:${o.statusColor};color:#fff;font-size:12px;font-weight:bold;padding:5px 12px;border-radius:99px;margin-bottom:14px">${o.status}</div>` : ''}
      <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:26px;line-height:1.2;margin:0 0 12px">${esc(o.title)}</h1>
      <p style="font-size:15px;line-height:1.6;margin:0 0 6px">${esc(o.intro)}</p>
      ${note ? `<div style="background:#fbf6ee;border-left:3px solid ${C.gold};padding:14px 16px;margin:18px 0;font-size:14px;line-height:1.55"><div style="font-size:12px;color:${C.muted};margin-bottom:4px">${esc(o.noteLabel ?? `A note from ${STUDIO.owner}`)}</div>${esc(note).replace(/\n/g, '<br>')}</div>` : ''}
      ${o.withDetails === false ? '' : d.html}
      <div style="margin:22px 0 26px"><a href="${esc(o.link)}" style="display:inline-block;background:${C.gold};color:#fff;padding:12px 22px;border-radius:99px;font-size:14px;font-weight:bold;text-decoration:none">${esc(o.cta ?? 'View your booking')}</a></div>
    </td></tr>
    <tr><td style="padding:18px 32px 26px;border-top:1px solid ${C.line};font-size:12px;line-height:1.6;color:${C.muted}">
      ${STUDIO.name} · ${STUDIO.address} · ${STUDIO.phone}<br>
      This mailbox isn't monitored, so please don't reply to this email.<br>
      <i>Portfolio demo: Book the Look is an invented studio and no appointment will take place.</i>
    </td></tr>
  </table></div></body></html>`;
  const text = [
    `${STUDIO.name}`,
    '',
    o.title,
    '',
    o.intro,
    note ? `\n${o.noteLabel ?? `A note from ${STUDIO.owner}`}:\n${note}` : '',
    o.withDetails === false ? '' : `\n${d.text}`,
    '',
    `${o.cta ?? 'View your booking'}: ${o.link}`,
    '',
    'Portfolio demo: Book the Look is an invented studio and no appointment will take place.',
  ].join('\n').replace(/\n{3,}/g, '\n\n');
  return { html, text };
}

const smsNote = (note: string) => (note.trim() ? ` Note from ${STUDIO.owner}: ${note.trim().slice(0, 300)}` : '');

/**
 * Builds the email and/or text for one event.
 * `link` is the customer's booking page; `note` is the owner's optional message.
 */
export function compose(kind: Exclude<MessageKind, 'custom'>, b: AdminBooking, link: string, note = '', opts: { byCustomer?: boolean } = {}): Composed {
  switch (kind) {
    case 'received': {
      const m = layout(b, {
        title: 'Your request is being reviewed', status: 'Pending review', statusColor: '#9a7a35', link,
        intro: `Hi ${first(b)}, thank you for booking with ${STUDIO.name}. Your request has been received and your time is being held while ${STUDIO.owner} reviews it. You'll get an email and a text as soon as it has been confirmed or declined, usually within 24 hours.`,
        note: b.notes, noteLabel: 'Your message to the studio',
      });
      return { email: { subject: `We've received your booking request (${b.ref})`, ...m } };
    }
    case 'confirmed': {
      const m = layout(b, {
        title: "You're booked in", status: 'Confirmed', statusColor: '#2f7a55', link, note,
        intro: `Hi ${first(b)}, great news: your appointment is confirmed. Please arrive with your hair washed, detangled and free of products unless you've booked a wash. We'll text you a reminder the day before.`,
      });
      return {
        email: { subject: `Confirmed: ${b.serviceName}, ${when(b)}`, ...m },
        sms: `${STUDIO.name}: Hi ${first(b)}, your ${b.serviceName} on ${when(b)} is confirmed. See you then! Ref ${b.ref}.${smsNote(note)}`,
      };
    }
    case 'declined': {
      const m = layout(b, {
        title: "We couldn't accept this booking", status: 'Declined', statusColor: '#a33448', link: link.replace(/\/booking\/.*$/, '/book'), cta: 'Choose another time', note,
        intro: `Hi ${first(b)}, thank you for your request. Unfortunately ${STUDIO.owner} isn't able to take this appointment, so the time has been released and you haven't been charged anything. We'd love to see you another time.`,
      });
      return {
        email: { subject: `About your booking request (${b.ref})`, ...m },
        sms: `${STUDIO.name}: Hi ${first(b)}, sorry, we can't accept your request for ${when(b)}. Please check your email for details or pick another time online.${smsNote(note)}`,
      };
    }
    case 'cancelled': {
      if (opts.byCustomer) {
        const m = layout(b, {
          title: 'Your booking has been cancelled', status: 'Cancelled', statusColor: '#7a6670', link: link.replace(/\/booking\/.*$/, '/book'), cta: 'Book a new time',
          intro: `Hi ${first(b)}, as you asked, we've cancelled your appointment and released the time. Nothing has been charged. We hope to see you another time.`,
        });
        return {
          email: { subject: `You cancelled: ${b.serviceName}, ${when(b)}`, ...m },
          sms: `${STUDIO.name}: Hi ${first(b)}, your appointment on ${when(b)} is now cancelled, as requested. Ref ${b.ref}`,
        };
      }
      const m = layout(b, {
        title: 'Your appointment has been cancelled', status: 'Cancelled', statusColor: '#7a6670', link: link.replace(/\/booking\/.*$/, '/book'), cta: 'Book a new time', note,
        intro: `Hi ${first(b)}, we're sorry to let you know that your appointment has been cancelled by the studio. The time has been released. Please get in touch or book again whenever suits you.`,
      });
      return {
        email: { subject: `Cancelled: ${b.serviceName}, ${when(b)}`, ...m },
        sms: `${STUDIO.name}: Hi ${first(b)}, your appointment on ${when(b)} has been cancelled by the studio. Check your email for details.${smsNote(note)}`,
      };
    }
    case 'reminder': {
      const m = layout(b, {
        title: 'See you tomorrow', status: 'Reminder', statusColor: '#b8873a', link,
        intro: `Hi ${first(b)}, this is a reminder of your appointment tomorrow at ${fmtTime(b.startMin)}. It should take about ${fmtDuration(b.durationMin)}. Our address is ${STUDIO.address}.`,
      });
      return {
        email: { subject: `Reminder: ${b.serviceName} tomorrow at ${fmtTime(b.startMin)}`, ...m },
        sms: `${STUDIO.name}: Reminder, ${first(b)}: your ${b.serviceName} is tomorrow at ${fmtTime(b.startMin)} (about ${fmtDuration(b.durationMin)}). ${STUDIO.address}. Ref ${b.ref}`,
      };
    }
  }
}

/** A message the owner writes themselves, wrapped in the studio's email design. */
export function composeCustom(b: AdminBooking, link: string, subject: string, body: string): Composed {
  const m = layout(b, { title: subject, intro: `Hi ${first(b)},`, note: body, noteLabel: `Message from ${STUDIO.owner}`, withDetails: true, link });
  return { email: { subject: `${subject} (${b.ref})`, ...m }, sms: `${STUDIO.name}: ${body.trim()}`.slice(0, 480) };
}

// Hides most of an email address or phone number: d***@gmail.com, ••••• 0123.
export const mask = (channel: 'email' | 'sms', to: string) =>
  channel === 'email' ? to.replace(/^(.)[^@]*(@.*)$/, '$1***$2') : '••••• ' + to.replace(/\D/g, '').slice(-4);
