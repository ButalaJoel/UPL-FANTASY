import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CLUBS_WITH_LINKS, clubLinks } from './clubLinks';

describe('clubLinks', () => {
  it('uses the club names of clubs.csv, so the links show on the club pages', () => {
    const csv = readFileSync(new URL('../../../data/upl-2026-27/clubs.csv', import.meta.url), 'utf8');
    const names = csv.split(/\r?\n/).slice(1).map((l) => l.split(',')[1]);
    for (const name of CLUBS_WITH_LINKS) expect(names, name).toContain(name);
  });

  it('puts the website first and uses https everywhere', () => {
    for (const name of CLUBS_WITH_LINKS) {
      const links = clubLinks(name);
      expect(links[0].kind).toBe('website');
      for (const l of links) expect(l.url).toMatch(/^https:\/\//);
    }
  });

  it('gives nothing for a club without confirmed accounts', () => {
    expect(clubLinks('Police FC')).toEqual([]);
  });
});
