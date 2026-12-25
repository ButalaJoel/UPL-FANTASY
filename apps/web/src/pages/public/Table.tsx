import { shareTable, useAuth, useTable } from '@kiwanja/client';
import { ErrorBox, Loading, PageHeader } from '../../components/ui';
import { ShareButton } from '../../components/ShareButton';
import { LeagueTable } from '../../components/season';

export function TablePage() {
  const { data, isLoading, error } = useTable();
  const { user } = useAuth();
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorBox error={error} />;
  return (
    <div>
      <PageHeader title="UPL table" subtitle={`StarTimes Uganda Premier League ${data.season}. Built live from every result. Tap a club to open its page.`} actions={<ShareButton item={shareTable(data.season)} />} />
      <section className="card overflow-hidden">
        <LeagueTable rows={data.rows} highlight={user?.favouriteClubId ?? undefined} />
      </section>
      <div className="mt-3 flex flex-wrap gap-4 px-1 text-xs text-ink/50">
        <span className="flex items-center gap-1.5"><span className="h-3 w-1 rounded bg-gold" /> League leader</span>
        <span className="flex items-center gap-1.5"><span className="h-3 w-1 rounded bg-clay" /> Relegation places</span>
        <span>3 points for a win, 1 for a draw. Ties split by goal difference, then goals scored.</span>
      </div>
    </div>
  );
}
