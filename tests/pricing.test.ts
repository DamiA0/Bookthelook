import { describe, expect, it } from 'vitest';
import { quote } from '../shared/pricing';

const service = {
  pricePence: 15000,
  durationMin: 300,
  addons: [
    { id: 'hair', name: 'Hair', pricePence: 2500, extraMin: 0, note: null },
    { id: 'length', name: 'Length', pricePence: 2000, extraMin: 60, note: null },
    { id: 'beads', name: 'Beads', pricePence: null, extraMin: 0, note: 'Depends' },
  ],
};

describe('quote', () => {
  it('is the service alone with no add-ons', () => {
    expect(quote(service)).toMatchObject({ pricePence: 15000, durationMin: 300, hasTbc: false });
  });
  it('adds set prices and extra time', () => {
    expect(quote(service, ['hair', 'length'])).toMatchObject({ pricePence: 19500, durationMin: 360, hasTbc: false });
  });
  it('flags add-ons priced at the appointment without adding to the total', () => {
    expect(quote(service, ['beads'])).toMatchObject({ pricePence: 15000, hasTbc: true });
  });
  it('counts a repeated add-on once', () => {
    expect(quote(service, ['hair', 'hair'])?.pricePence).toBe(17500);
  });
  it('rejects an add-on the service does not offer', () => {
    expect(quote(service, ['nails'])).toBeNull();
  });
});
