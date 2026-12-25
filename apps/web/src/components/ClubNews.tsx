import { useNewsFeed } from '@kiwanja/client';
import { Newspaper } from 'lucide-react';
import { NewsHero, NewsRow } from './news';
import { Empty, ErrorBox, Loading } from './ui';

/** Every story tagged with one club: a lead story, then the rest, newest first. */
export function ClubNews({ clubId, clubName }: { clubId: string; clubName: string }) {
  const feed = useNewsFeed(undefined, 12, clubId);
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  if (feed.isLoading) return <Loading />;
  if (feed.error) return <ErrorBox error={feed.error} />;
  if (!items.length)
    return (
      <div className="card">
        <Empty icon={<Newspaper className="h-10 w-10" />} title={`No ${clubName} news yet`}>
          Stories that mention the club appear here, from our writers, upl.co.ug and fufa.co.ug.
        </Empty>
      </div>
    );
  return (
    <div className="space-y-5">
      <NewsHero a={items[0]} />
      {items.length > 1 && (
        <div className="card grid gap-1 p-2 md:grid-cols-2">
          {items.slice(1).map((a) => (
            <NewsRow key={a.id} a={a} />
          ))}
        </div>
      )}
      {feed.hasNextPage && (
        <button className="btn-ghost w-full" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
          {feed.isFetchingNextPage ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}
