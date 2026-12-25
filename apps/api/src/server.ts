import { createServer } from 'node:http';
import { createApp } from './app.js';
import { config } from './config.js';
import { prisma } from './db.js';
import { initRealtime } from './lib/realtime.js';
import { sendDueClubAlerts } from './services/clubAlerts.js';
import { sendDeadlineReminders } from './services/deadlineReminders.js';
import { startDueGameweeks } from './services/gameweeks.js';
import { runNewsImport } from './services/newsImport.js';
import { runResultsImport } from './services/resultsImport.js';
import { recomputeFixture } from './services/scoringPipeline.js';

const app = createApp();
const server = createServer(app);
initRealtime(server);

/**
 * Live matches: player minutes grow with the clock (appearance and clean-sheet points depend on
 * minutes), so live fixtures are re-scored once a minute even when no event arrives.
 */
setInterval(async () => {
  try {
    const live = await prisma.fixture.findMany({ where: { status: { in: ['FIRST_HALF', 'SECOND_HALF'] } }, select: { id: true } });
    for (const f of live) await recomputeFixture(f.id);
  } catch (e) {
    console.error('live tick failed', e);
  }
}, 60_000).unref();

/**
 * News from upl.co.ug and fufa.co.ug: checked a minute after start, then every 20 minutes.
 * Switch it off, or make imports wait as drafts, in Data Ops > News.
 */
const importNews = () => runNewsImport().catch((e) => console.error('news-import failed', e));
setTimeout(importNews, 60_000).unref();
setInterval(importNews, 20 * 60_000).unref();

/**
 * Fixtures, results and match sheets from upl.co.ug: checked soon after start, then every 20 minutes.
 * Switch it off in Data Ops > Fixtures.
 */
const importResults = () => runResultsImport().catch((e) => console.error('results-import failed', e));
setTimeout(importResults, 15_000).unref();
setInterval(importResults, 20 * 60_000).unref();

/** Line-ups lock when a deadline passes, also one that passed while the server was asleep. */
const startGameweeks = () => startDueGameweeks().catch((e) => console.error('starting gameweeks failed', e));
void startGameweeks();
setInterval(startGameweeks, 60_000).unref();

/** Fantasy deadline reminders (a day and two hours before), checked every 10 minutes. */
setInterval(() => sendDeadlineReminders().catch((e) => console.error('deadline reminders failed', e)), 10 * 60_000).unref();

/** Alerts for followed clubs that no analyst tap sets off: match reminders, line-ups, imported results and news. */
setInterval(() => sendDueClubAlerts().catch((e) => console.error('club alerts failed', e)), 5 * 60_000).unref();

server.listen(config.port, () => {
  console.log(`UPL Fantasy API listening on http://localhost:${config.port}`);
});

const shutdown = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
// A failed background job must never take the API down during a live match.
process.on('unhandledRejection', (e) => console.error('Unhandled rejection', e));
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
