import { newsImageUrl, sourceSite, timeAgo, useClubs, useNewsArticle, useNewsFeed, useNewsStories } from '@kiwanja/client';
import { NEWS_CATEGORIES } from '@kiwanja/core';
import { ArrowLeft, ExternalLink, Newspaper, Share2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ClubCrest } from '../../components/brand';
import { NewsBody, NewsHero, NewsRow, NewsTile, StoryCarousel } from '../../components/news';
import { VideoPlayer } from '../../components/newsHub';
import { Empty, ErrorBox, Loading, Tabs } from '../../components/ui';
import { useAuth } from '../../hooks/auth';

export function NewsPage() {
  const { user, can } = useAuth();
  const stories = useNewsStories();
  const clubs = useClubs();
  const [category, setCategory] = useState<string>('');
  const [club, setClub] = useState<string>('');
  const feed = useNewsFeed(category || undefined, 20, club || undefined);
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];
  const featured = !category && !club ? feed.data?.pages[0]?.featured : null;
  const clubName = clubs.data?.find((c) => c.id === club)?.name;
  const rest = items.filter((a) => a.id !== featured?.id);
  const tiles = rest.slice(0, 4);
  const list = rest.slice(4);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-extrabold">Latest</h1>
        {can('news.manage') && (
          <Link to="/ops/news" className="btn-ghost text-xs">
            Write news
          </Link>
        )}
      </div>

      <StoryCarousel stories={stories.data} />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <Tabs value={category} onChange={setCategory} options={[{ value: '', label: 'All' }, ...NEWS_CATEGORIES.map((c) => ({ value: c, label: c }))]} />
        </div>
        <select className="input sm:w-52" value={club} onChange={(e) => setClub(e.target.value)} aria-label="Club">
          <option value="">All clubs</option>
          {user?.favouriteClubId && <option value={user.favouriteClubId}>★ My club</option>}
          {clubs.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <ErrorBox error={feed.error} />
      {feed.isLoading ? (
        <Loading />
      ) : !items.length ? (
        <div className="card">
          <Empty icon={<Newspaper className="h-10 w-10" />} title={category || clubName ? `No ${[clubName, category].filter(Boolean).join(' ')} news yet` : 'No news yet'}>
            Stories, match reports and the Team of the Week will appear here.
          </Empty>
        </div>
      ) : (
        <>
          {featured && <NewsHero a={featured} />}
          {tiles.length > 0 && (
            <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
              {tiles.map((a) => (
                <NewsTile key={a.id} a={a} className="w-[62vw] max-w-[260px] shrink-0 snap-start md:w-auto md:max-w-none" />
              ))}
            </div>
          )}
          {list.length > 0 && (
            <section className="card p-2 sm:p-3">
              <h2 className="px-2 pb-1 pt-2 font-display text-lg font-bold">More news</h2>
              <div className="grid gap-1 md:grid-cols-2">
                {list.map((a) => (
                  <NewsRow key={a.id} a={a} />
                ))}
              </div>
            </section>
          )}
          {feed.hasNextPage && (
            <button className="btn-ghost w-full" onClick={() => feed.fetchNextPage()} disabled={feed.isFetchingNextPage}>
              {feed.isFetchingNextPage ? 'Loading…' : 'Load more'}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function ArticlePage() {
  const { slug } = useParams();
  const { data: a, isLoading, error } = useNewsArticle(slug);
  const clubs = useClubs();
  const [copied, setCopied] = useState(false);
  if (isLoading) return <Loading />;
  if (error || !a)
    return (
      <div className="card">
        <Empty icon={<Newspaper className="h-10 w-10" />} title="Article not found">
          <Link to="/news" className="font-semibold text-pitch">
            Back to news
          </Link>
        </Empty>
      </div>
    );
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: a.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* cancelled */
    }
  };
  const cover = newsImageUrl(a.coverImageUrl);
  return (
    <article className="mx-auto max-w-3xl">
      <Link to="/news" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-pitch">
        <ArrowLeft className="h-4 w-4" /> News
      </Link>
      <div className="text-xs font-bold uppercase tracking-wider text-pitch">{a.category}</div>
      <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight md:text-5xl">{a.title}</h1>
      {a.summary && <p className="mt-3 text-lg text-ink/70">{a.summary}</p>}
      <div className="mt-4 flex items-center justify-between gap-3 border-y border-ink/10 py-3 text-sm text-ink/60">
        <span>
          {a.author && <span className="font-semibold text-ink">{a.author} · </span>}
          {timeAgo(a.publishedAt)} · {a.sourceUrl ? `via ${sourceSite(a.sourceUrl)}` : `${a.readingMinutes} min read`}
        </span>
        <button onClick={share} className="inline-flex items-center gap-1.5 font-semibold text-pitch">
          <Share2 className="h-4 w-4" /> {copied ? 'Link copied' : 'Share'}
        </button>
      </div>
      {a.videoUrl ? (
        <div className="mt-5">
          <VideoPlayer url={a.videoUrl} poster={a.coverImageUrl} />
        </div>
      ) : (
        cover && <img src={cover} alt="" className="-mx-4 mt-5 w-[calc(100%+2rem)] max-w-none sm:mx-0 sm:w-full sm:rounded-3xl" />
      )}
      {a.body && (
        <div className="mt-6">
          <NewsBody body={a.body} />
        </div>
      )}
      {a.sourceUrl && (
        <a href={a.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-6 flex items-center justify-between gap-3 rounded-2xl bg-ink p-4 text-white hover:bg-ink-700">
          <span>
            <span className="block text-xs font-semibold uppercase tracking-wider text-gold">From {a.sourceName}</span>
            <span className="block font-display font-bold">Read the full story on {sourceSite(a.sourceUrl)}</span>
          </span>
          <ExternalLink className="h-5 w-5 shrink-0" />
        </a>
      )}
      {!!a.clubIds.length && (
        <div className="mt-6 flex flex-wrap gap-2">
          {clubs.data
            ?.filter((c) => a.clubIds.includes(c.id))
            .map((c) => (
              <Link key={c.id} to={`/clubs/${c.id}`} className="inline-flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-sm font-semibold shadow-card ring-1 ring-ink/5 hover:ring-pitch">
                <ClubCrest club={c} size={24} /> {c.name}
              </Link>
            ))}
        </div>
      )}
      {!!a.more?.length && (
        <section className="mt-10">
          <h2 className="mb-3 font-display text-xl font-bold">Read next</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {a.more.map((m) => (
              <NewsTile key={m.id} a={m} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
