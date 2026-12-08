import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from 'node:fs';
const slugs = readFileSync('scripts/tmp-slugs.txt', 'utf8').split('\n').filter(Boolean);
mkdirSync('out', { recursive: true });
const t = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#8217;/g, "'").replace(/\s+/g, ' ').trim();
await Promise.all([0, 1, 2, 3].map(async (w) => {
  for (let i = w; i < slugs.length; i += 4) {
    const slug = slugs[i];
    let html = null;
    for (let a = 0; a < 3 && !html; a++) {
      try {
        const r = await fetch(`https://upl.co.ug/player/${slug}/`, { signal: AbortSignal.timeout(40000) });
        if (r.ok) html = await r.text();
      } catch {}
    }
    if (!html) { appendFileSync('out/players.tsv', `${slug}\tFAILED\t\t\n`); continue; }
    const team = /Current Team\s*<\/(?:dt|th|strong|span)>\s*<(?:dd|td|span)[^>]*>([\s\S]*?)<\/(?:dd|td|span)>/i.exec(html);
    const nat = /Nationality\s*<\/(?:dt|th|strong|span)>\s*<(?:dd|td|span)[^>]*>([\s\S]*?)<\/(?:dd|td|span)>/i.exec(html);
    const num = /sp-player-number[^>]*>\s*(\d{1,2})\s*</i.exec(html);
    appendFileSync('out/players.tsv', `${slug}\t${team ? t(team[1]) : ''}\t${num ? num[1] : ''}\t${nat ? t(nat[1]) : ''}\n`);
    if (!team) writeFileSync(`out/${slug}.html`, html);
  }
}));
console.log(readFileSync('out/players.tsv', 'utf8'));
