import { describe, expect, it } from 'vitest';
import type { AdminBooking } from '../shared/types';
import { compose, composeCustom, esc, mask } from '../worker/lib/templates';

const b: AdminBooking = {
  id: 'abc', ref: 'BTL-TEST01', serviceId: 'feed-in', serviceName: 'Feed-in cornrows', date: '2027-01-15', startMin: 600,
  durationMin: 150, pricePence: 7500, hasTbc: true, addons: [{ id: 'beads', name: 'Beads & gold cuffs', pricePence: null }],
  name: 'Amara <script>Okafor', email: 'amara@example.com', phone: '07700 900123', notes: 'Can I bring <b>my own</b> beads?',
  status: 'pending', ownerNote: '', createdAt: '', decidedAt: null,
};
const link = 'https://example.test/booking/abc';

describe('templates', () => {
  it('escapes HTML special characters', () => {
    expect(esc(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
  });

  it('never puts customer input into the email unescaped', () => {
    const { email } = compose('received', b, link);
    expect(email!.html).not.toContain('<b>my own</b>');
    expect(email!.html).toContain('&lt;b&gt;my own&lt;/b&gt;');
  });

  it('sends only an email when a request is received', () => {
    const m = compose('received', b, link);
    expect(m.email!.subject).toContain('BTL-TEST01');
    expect(m.sms).toBeUndefined();
  });

  it('sends an email and a text on confirmation, including the owner note', () => {
    const m = compose('confirmed', b, link, 'Bring a scarf');
    expect(m.email!.html).toContain('Bring a scarf');
    expect(m.sms).toContain('Fri 15 Jan at 10:00');
    expect(m.sms).toContain('Bring a scarf');
  });

  it('points declined emails at the booking page for a new time', () => {
    const m = compose('declined', b, link);
    expect(m.email!.html).toContain('https://example.test/book');
    expect(m.email!.text).toContain('Choose another time: https://example.test/book');
  });

  it('includes date, time and add-ons in the plain-text version', () => {
    const { email } = compose('reminder', b, link);
    expect(email!.text).toMatch(/Friday,? 15 January 2027/);
    expect(email!.text).toContain('10:00 to 12:30');
    expect(email!.text).toContain('Beads & gold cuffs');
  });

  it('wraps an owner message and keeps texts short', () => {
    const m = composeCustom(b, link, 'Running late', 'x'.repeat(900));
    expect(m.email!.subject).toBe('Running late (BTL-TEST01)');
    expect(m.sms!.length).toBeLessThanOrEqual(480);
  });

  it('masks addresses on the public inbox', () => {
    expect(mask('email', 'amara@example.com')).toBe('a***@example.com');
    expect(mask('sms', '07700 900123')).toBe('••••• 0123');
  });
});
