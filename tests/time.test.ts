import { describe, expect, it } from 'vitest';
import { addDays, blocksFor, daysInMonth, freeStarts, nowIn, weekday, fmtPrice, fmtDuration } from '../shared/time';

describe('blocksFor', () => {
  it('lists every 30-minute block an appointment covers', () => {
    expect(blocksFor(600, 90)).toEqual([600, 630, 660]);
    expect(blocksFor(540, 30)).toEqual([540]);
  });
});

describe('freeStarts', () => {
  const hours = { openMin: 540, closeMin: 720 }; // 09:00 to 12:00

  it('only offers starts where the whole appointment fits before closing', () => {
    expect(freeStarts(hours, new Set(), 120)).toEqual([540, 570, 600]);
  });

  it('skips any start that would overlap a taken block', () => {
    // 10:00 to 10:30 is booked, so a 60-minute appointment can't start at 09:30 or 10:00.
    expect(freeStarts(hours, new Set([600]), 60)).toEqual([540, 630, 660]);
  });

  it('returns nothing on a day off', () => {
    expect(freeStarts(null, new Set(), 60)).toEqual([]);
  });

  it('hides times earlier than the minimum notice', () => {
    expect(freeStarts(hours, new Set(), 60, 600)).toEqual([600, 630, 660]);
  });
});

describe('dates', () => {
  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
  it('lists the days of a month', () => {
    expect(daysInMonth('2028-02')).toHaveLength(29);
  });
  it('knows the weekday', () => {
    expect(weekday('2026-12-16')).toBe(3); // Wednesday
  });
  it('gives the local date and time in the studio time zone', () => {
    // 23:30 UTC on 30 June is 00:30 on 1 July in London (summer time).
    expect(nowIn('Europe/London', new Date('2026-06-30T23:30:00Z'))).toEqual({ date: '2026-07-01', minutes: 30 });
  });
});

describe('formatting', () => {
  it('formats prices and durations', () => {
    expect(fmtPrice(15000)).toBe('£150');
    expect(fmtPrice(4550)).toBe('£45.50');
    expect(fmtDuration(390)).toBe('6 hrs 30 min');
  });
});
