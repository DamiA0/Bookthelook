import type { AdminBooking, Channel, Delivery, Message, MessageKind } from '../../shared/types';
import { compose, composeCustom, type Composed, type Email } from './templates';

// Sends the studio's emails and texts, and keeps a copy of each one.
//
// Email: sent through Resend (free tier) when RESEND_API_KEY and MAIL_FROM are set.
//        Without them, emails are only shown in the on-site inbox ("demo").
// Texts: there is no free SMS service, so texts are always "demo" and appear in
//        the on-site inbox. Swapping in a paid provider (e.g. Twilio) would only
//        change sendSms() below.
//
// Because this is a public demo where anyone can type any address, real emails
// are capped per address and per day to stop it being used to spam people.
const PER_ADDRESS_PER_DAY = 5;
const TOTAL_PER_DAY = 80; // Resend's free plan allows 100 a day

const bookingLink = (env: Env, b: AdminBooking) => `${env.SITE_URL}/booking/${b.id}`;

async function sendEmail(env: Env, to: string, m: Email): Promise<{ delivery: Delivery; error?: string }> {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return { delivery: 'demo' };

  const limits = await env.DB.prepare(
    `SELECT
       SUM(CASE WHEN to_addr = ?1 THEN 1 ELSE 0 END) AS mine,
       COUNT(*) AS total
     FROM messages WHERE channel = 'email' AND delivery = 'sent' AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day')`
  ).bind(to).first<{ mine: number | null; total: number }>();
  if ((limits?.mine ?? 0) >= PER_ADDRESS_PER_DAY || (limits?.total ?? 0) >= TOTAL_PER_DAY) return { delivery: 'limited' };

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject: m.subject, html: m.html, text: m.text }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return { delivery: 'sent' };
    const detail = await res.text().catch(() => '');
    console.error('Resend error', res.status, detail);
    return { delivery: 'failed', error: `Email service returned ${res.status}` };
  } catch (err) {
    console.error('Resend request failed', err);
    return { delivery: 'failed', error: 'Could not reach the email service' };
  }
}

// Texts are shown in the on-site inbox only (no free SMS provider exists).
async function sendSms(): Promise<{ delivery: Delivery; error?: string }> {
  return { delivery: 'demo' };
}

async function deliver(env: Env, b: AdminBooking, kind: MessageKind, composed: Composed, channels: Channel[]): Promise<Message[]> {
  const out: Message[] = [];
  for (const channel of channels) {
    const email = channel === 'email' ? composed.email : undefined;
    const sms = channel === 'sms' ? composed.sms : undefined;
    if (!email && !sms) continue;

    const to = channel === 'email' ? b.email : b.phone;
    const result = email ? await sendEmail(env, to, email) : await sendSms();
    const msg: Message = {
      id: crypto.randomUUID(), bookingId: b.id, channel, kind, to,
      subject: email?.subject ?? null, text: email?.text ?? sms!, html: email?.html ?? null,
      delivery: result.delivery, createdAt: new Date().toISOString(),
    };
    await env.DB.prepare(
      `INSERT INTO messages (id, booking_id, channel, kind, to_addr, subject, body_text, body_html, delivery, error, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`
    ).bind(msg.id, msg.bookingId, channel, kind, to, msg.subject, msg.text, msg.html, msg.delivery, result.error ?? null, msg.createdAt).run();
    out.push(msg);
  }
  return out;
}

/** Sends the automatic messages for a booking event. Never throws: a messaging problem must not undo a booking. */
export async function notify(env: Env, b: AdminBooking, kind: Exclude<MessageKind, 'custom'>, note = '', opts: { byCustomer?: boolean } = {}): Promise<Message[]> {
  try {
    return await deliver(env, b, kind, compose(kind, b, bookingLink(env, b), note, opts), ['email', 'sms']);
  } catch (err) {
    console.error('notify failed', kind, b.id, err);
    return [];
  }
}

/** Sends a message the owner wrote, to the channels they picked. */
export function notifyCustom(env: Env, b: AdminBooking, channels: Channel[], subject: string, body: string): Promise<Message[]> {
  return deliver(env, b, 'custom', composeCustom(b, bookingLink(env, b), subject, body), channels);
}
