import { useNewsFeed } from '@kiwanja/client';
import { NewsHero, NewsRow } from './News';
import { Button, Card, Empty, ErrorView, Loading } from './ui';

/** Every story tagged with one club: a lead story, then the rest, newest first. */
export function ClubNews({ clubId, clubName }: { clubId: string; clubName: string }) {
  const feed = useNewsFeed(undefined, 12, clubId);
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  if (feed.isLoading) return <Loading />;
  if (feed.error) return <ErrorView error={feed.error} onRetry={feed.refetch} />;
  if (!items.length)
    return (
      <Empty icon="newspaper-outline" title={`No ${clubName} news yet`}>
        Stories that mention the club appear here, from our writers, upl.co.ug and fufa.co.ug.
      </Empty>
    );
  return (
    <>
      <NewsHero a={items[0]} />
      {items.length > 1 ? (
        <Card>
          {items.slice(1).map((a) => (
            <NewsRow key={a.id} a={a} />
          ))}
        </Card>
      ) : null}
      {feed.hasNextPage ? <Button variant="ghost" title="Load more" loading={feed.isFetchingNextPage} onPress={() => feed.fetchNextPage()} /> : null}
    </>
  );
}
