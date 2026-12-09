import { describe, expect, it } from 'vitest';
import { buildEntityIndex, buildQuiz, linkText, parseVideoUrl } from './newsHub';

const clubs = [
  { id: 'c1', name: 'SC Villa', shortName: 'VIL' },
  { id: 'c2', name: 'NEC FC', shortName: 'NEC' },
  { id: 'c3', name: 'Kitara FC', shortName: 'KIT' },
];
const players = [
  { id: 'p1', firstName: 'Allan', lastName: 'Okello' },
  { id: 'p2', firstName: 'NEC', lastName: 'Keeper 1' },
];

describe('article links', () => {
  const index = buildEntityIndex(clubs, players);
  it('links clubs, players and rule words, each once', () => {
    const used = new Set<string>();
    const a = linkText('SC Villa beat NEC FC. Allan Okello was captain. SC Villa top.', index, used);
    const links = a.filter((s) => s.link).map((s) => `${s.link!.kind}:${s.text}`);
    expect(links).toEqual(['club:SC Villa', 'club:NEC FC', 'player:Allan Okello', 'rule:captain']);
    expect(a.map((s) => s.text).join('')).toBe('SC Villa beat NEC FC. Allan Okello was captain. SC Villa top.');
  });
  it('links a club named without "FC" and skips placeholder players', () => {
    const a = linkText('Kitara won. NEC Keeper 1 saved.', index);
    expect(a.filter((s) => s.link).map((s) => s.text)).toEqual(['Kitara']);
  });
});

describe('video links', () => {
  it('reads YouTube and file links', () => {
    expect(parseVideoUrl('https://youtu.be/abcdefg')).toMatchObject({ type: 'youtube', id: 'abcdefg' });
    expect(parseVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toMatchObject({ type: 'youtube', id: 'dQw4w9WgXcQ' });
    expect(parseVideoUrl('https://cdn.example.com/a.mp4')).toEqual({ type: 'file', url: 'https://cdn.example.com/a.mp4' });
  });
});

describe('quiz', () => {
  it('always includes the right answer', () => {
    const row = (id: string, name: string, gf: number) => ({ clubId: id, club: { id, name, shortName: id, primaryColor: '', secondaryColor: '', origin: '' }, goalsFor: gf }) as never;
    const q = buildQuiz([row('a', 'Alpha', 10), row('b', 'Beta', 20), row('c', 'Gamma', 5)], []);
    expect(q[0].options[q[0].answer]).toBe('Alpha');
    expect(q[1].options[q[1].answer]).toBe('Beta');
  });
});
