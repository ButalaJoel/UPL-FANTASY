import { describe, expect, it } from 'vitest';
import { newsArticleSchema, parseNewsBody, readingMinutes, slugify } from '../src/news.js';

describe('news helpers', () => {
  it('parses paragraphs, headings and pictures', () => {
    expect(parseNewsBody('One\nline.\n\n## Big moment\n![The goal](/api/news/images/abc)\nTwo.')).toEqual([
      { type: 'p', text: 'One line.' },
      { type: 'h', text: 'Big moment' },
      { type: 'img', url: '/api/news/images/abc', caption: 'The goal' },
      { type: 'p', text: 'Two.' },
    ]);
  });
  it('makes slugs and reading times', () => {
    expect(slugify('Okéllo wins Player of the Week! 🌟')).toBe('okello-wins-player-of-the-week');
    expect(slugify('Villa end NEC’s run')).toBe('villa-end-necs-run');
    expect(readingMinutes('word '.repeat(450))).toBe(2);
  });
  it('accepts only uploaded or https pictures', () => {
    expect(newsArticleSchema.safeParse({ title: 'Hello', coverImageUrl: 'javascript:alert(1)' }).success).toBe(false);
    expect(newsArticleSchema.safeParse({ title: 'Hello', coverImageUrl: 'https://example.com/a.jpg' }).success).toBe(true);
  });
});
