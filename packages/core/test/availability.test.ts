import { describe, expect, it } from 'vitest';
import { availabilityLevel, availabilityText, chanceOf, startingPrices } from '../src/availability.js';

describe('availability', () => {
  it('fit players have no flag', () => {
    expect(availabilityLevel({ status: 'AVAILABLE' })).toBe('none');
    expect(availabilityText({ status: 'AVAILABLE' })).toBeNull();
  });
  it('doubtful defaults to 50%, injured and suspended to 0%', () => {
    expect(chanceOf({ status: 'DOUBTFUL' })).toBe(50);
    expect(availabilityLevel({ status: 'DOUBTFUL' })).toBe('amber');
    expect(availabilityLevel({ status: 'INJURED', chanceOfPlaying: 25 })).toBe('amber');
    expect(availabilityLevel({ status: 'SUSPENDED' })).toBe('red');
  });
  it('writes the news line', () => {
    expect(availabilityText({ status: 'INJURED', statusNote: 'Hamstring', chanceOfPlaying: 25, expectedReturn: '2026-12-20T00:00:00Z' })).toBe('Injured: Hamstring. 25% chance of playing. Expected back 20 Dec');
    expect(availabilityText({ status: 'SUSPENDED', suspensionMatches: 1 })).toBe('Suspended. Misses 1 more match. 0% chance of playing');
  });
});

describe('starting prices', () => {
  const p = (id: string, position: 'GK' | 'DEF' | 'MID' | 'FWD', goals: number, assists: number, appearances: number) => ({ id, position, stats: { goals, assists, yellowCards: 0, redCards: 0, appearances }, clubMatches: 14, clubCleanSheetRate: 0.3, clubWinRate: 0.5 });
  it('ranks players within their position and keeps the FPL ranges', () => {
    const prices = startingPrices([p('star', 'FWD', 7, 4, 14), p('mid', 'FWD', 2, 0, 10), p('sub', 'FWD', 0, 0, 2), p('none', 'FWD', 0, 0, 0), p('gk', 'GK', 0, 0, 13)]);
    expect(prices.get('star')).toBe(110);
    expect(prices.get('none')).toBe(45);
    expect(prices.get('star')!).toBeGreaterThan(prices.get('mid')!);
    expect(prices.get('mid')!).toBeGreaterThan(prices.get('sub')!);
    expect(prices.get('gk')!).toBeLessThanOrEqual(60);
    for (const v of prices.values()) expect(v % 5).toBe(0);
  });
});
