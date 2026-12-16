import type { Addon, Service } from './types';

export type Quote = {
  durationMin: number; // service time + extra time from add-ons
  pricePence: number; // service price + add-ons with a set price
  hasTbc: boolean; // some add-ons will be priced at the appointment
  chosen: Addon[];
};

/**
 * Works out the length and estimated price of a booking.
 * Used by the booking page (to show the total) and by the API (to save it),
 * so the two can never disagree. Returns null if an add-on isn't offered for this service.
 */
export function quote(service: Pick<Service, 'pricePence' | 'durationMin' | 'addons'>, addonIds: string[] = []): Quote | null {
  const unique = [...new Set(addonIds)];
  const chosen = unique.map((id) => service.addons.find((a) => a.id === id));
  if (chosen.some((a) => !a)) return null;
  const list = chosen as Addon[];
  return {
    durationMin: service.durationMin + list.reduce((t, a) => t + a.extraMin, 0),
    pricePence: service.pricePence + list.reduce((t, a) => t + (a.pricePence ?? 0), 0),
    hasTbc: list.some((a) => a.pricePence == null),
    chosen: list,
  };
}
