import { describe, expect, it } from 'vitest';
import { groupLeagues, inviteLink, inviteMessage, movement } from './leagues';

describe('leagues', () => {
  it('shows rank movement like FPL', () => {
    expect(movement(3, 5)).toBe('up');
    expect(movement(5, 3)).toBe('down');
    expect(movement(4, 4)).toBe('same');
    expect(movement(4, null)).toBe('none');
  });
  it('groups my leagues as private, public, head-to-head then general', () => {
    const l = (o: object) => ({ isSystem: false, type: 'CLASSIC' as const, visibility: 'PRIVATE' as const, ...o });
    const groups = groupLeagues([l({ isSystem: true, visibility: 'PUBLIC' }), l({ type: 'H2H' }), l({}), l({ visibility: 'PUBLIC' })]);
    expect(groups.map((g) => g.key)).toEqual(['PRIVATE', 'PUBLIC', 'H2H', 'GENERAL']);
  });
  it('builds invite links and text', () => {
    expect(inviteLink('AB12CD', 'https://x.test/')).toBe('https://x.test/leagues/join/AB12CD');
    expect(inviteMessage({ name: 'Office', code: 'AB12CD' }, 'https://x.test')).toContain('code AB12CD');
  });
});
