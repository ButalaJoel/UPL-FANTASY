import { isNewArticle, newsImageUrl, sourceSite, storyCaption, timeAgo, type NewsSummary } from '@kiwanja/client';
import { parseNewsBody } from '@kiwanja/core';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Newspaper, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useArticleLinker } from './newsHub';

/** Cover picture, or a branded pitch pattern with the section name when an article has none. */
export function NewsCover({ a, className, label = true }: { a: Pick<NewsSummary, 'coverImageUrl' | 'category'>; className?: string; label?: boolean }) {
  const src = newsImageUrl(a.coverImageUrl);
  if (src) return <img src={src} alt="" loading="lazy" className={clsx('h-full w-full object-cover', className)} />;
  return (
    <div className={clsx('league-bg flex h-full w-full flex-col items-center justify-center gap-1 text-white/90', className)}>
      <Newspaper className="h-8 w-8 text-gold" />
      {label && <span className="px-2 text-center font-display text-xs font-bold uppercase tracking-wider">{a.category}</span>}
    </div>
  );
}

export function NewBadge({ a }: { a: Pick<NewsSummary, 'publishedAt'> }) {
  if (!isNewArticle(a.publishedAt)) return null;
  return <span className="absolute left-3 top-3 rounded-full bg-gold px-2.5 py-0.5 text-[11px] font-bold text-ink shadow">New</span>;
}

/** Tall picture card with the headline over a dark fade, as in the Premier League app's carousels. */
export function NewsTile({ a, className }: { a: NewsSummary; className?: string }) {
  return (
    <Link to={`/news/${a.slug}`} className={clsx('group relative block overflow-hidden rounded-2xl bg-ink shadow-card', className)}>
      <div className="aspect-[4/5] w-full transition duration-300 group-hover:scale-[1.03]">
        <NewsCover a={a} />
      </div>
      <NewBadge a={a} />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/85 to-transparent p-3 pt-12">
        <div className="text-[10px] font-bold uppercase tracking-wider text-gold">
          {a.category}
          {a.sourceUrl && <span className="text-white/60"> · {sourceSite(a.sourceUrl)}</span>}
        </div>
        <div className="mt-0.5 line-clamp-3 font-display text-[15px] font-bold leading-snug text-white">{a.title}</div>
      </div>
    </Link>
  );
}

/** Row card: picture on the left, headline and time on the right. */
export function NewsRow({ a }: { a: NewsSummary }) {
  return (
    <Link to={`/news/${a.slug}`} className="group flex gap-3 rounded-2xl p-2 transition hover:bg-ink/5">
      <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-ink sm:h-24 sm:w-36">
        <NewsCover a={a} label={false} />
      </div>
      <div className="min-w-0 flex-1 py-0.5">
        <div className="text-[10px] font-bold uppercase tracking-wider text-pitch">{a.category}</div>
        <div className="line-clamp-2 font-display text-sm font-bold leading-snug group-hover:underline sm:text-base">{a.title}</div>
        <div className="mt-1 text-xs text-ink/50">
          {timeAgo(a.publishedAt)} · {a.sourceUrl ? sourceSite(a.sourceUrl) : `${a.readingMinutes} min read`}
        </div>
      </div>
    </Link>
  );
}

/** Big lead story. */
export function NewsHero({ a }: { a: NewsSummary }) {
  return (
    <Link to={`/news/${a.slug}`} className="group relative block overflow-hidden rounded-3xl bg-ink shadow-card">
      <div className="aspect-[16/10] w-full transition duration-300 group-hover:scale-[1.02] md:aspect-[21/9]">
        <NewsCover a={a} />
      </div>
      <NewBadge a={a} />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/80 to-transparent p-5 pt-20 md:p-8">
        <div className="text-xs font-bold uppercase tracking-wider text-gold">
          {a.category}
          {a.sourceUrl && <span className="text-white/60"> · {sourceSite(a.sourceUrl)}</span>}
        </div>
        <h2 className="mt-1 max-w-3xl font-display text-2xl font-extrabold leading-tight text-white md:text-4xl">{a.title}</h2>
        {a.summary && <p className="mt-2 line-clamp-2 max-w-2xl text-sm text-white/75 md:text-base">{a.summary}</p>}
      </div>
    </Link>
  );
}

/** Horizontal strip of story circles. Tapping one opens the full-screen story viewer. */
export function StoryCarousel({ stories }: { stories: NewsSummary[] | undefined }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!stories?.length) return null;
  return (
    <>
      <div className="scrollbar-none -mx-4 flex gap-4 overflow-x-auto px-4 pb-1">
        {stories.map((s, i) => (
          <button key={s.id} onClick={() => setOpen(i)} className="flex w-[88px] shrink-0 flex-col items-center gap-1.5 text-center md:w-24">
            <span className="rounded-full bg-gradient-to-tr from-gold via-pitch-400 to-pitch p-[3px]">
              <span className="block rounded-full bg-paper p-[3px]">
                <span className="block h-[72px] w-[72px] overflow-hidden rounded-full bg-ink md:h-20 md:w-20">
                  <NewsCover a={s} label={false} />
                </span>
              </span>
            </span>
            <span className="line-clamp-2 text-xs font-bold leading-tight">{storyCaption(s)}</span>
          </button>
        ))}
      </div>
      {open !== null && createPortal(<StoryViewer stories={stories} start={open} onClose={() => setOpen(null)} />, document.body)}
    </>
  );
}

const STORY_MS = 6000;

/** Full-screen stories with progress bars: tap right for next, left for previous; each one advances on its own. */
export function StoryViewer({ stories, start, onClose }: { stories: NewsSummary[]; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const go = useCallback(
    (d: number) => {
      setElapsed(0);
      setI((cur) => {
        const n = cur + d;
        if (n >= stories.length) {
          onClose();
          return cur;
        }
        return Math.max(0, n);
      });
    },
    [stories.length, onClose],
  );
  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setElapsed((e) => e + 100), 100);
    return () => clearInterval(t);
  }, [paused, i]);
  useEffect(() => {
    if (elapsed >= STORY_MS) go(1);
  }, [elapsed, go]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [go, onClose]);
  const s = stories[i];
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/95" role="dialog" aria-modal aria-label="Stories">
      <div className="relative h-full w-full max-w-md overflow-hidden bg-ink sm:h-[92vh] sm:rounded-3xl" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        <NewsCover a={s} className="absolute inset-0" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/70 via-transparent to-ink" />
        <div className="absolute inset-x-3 top-3 flex gap-1">
          {stories.map((x, j) => (
            <div key={x.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              <div className="h-full bg-white" style={{ width: j < i ? '100%' : j > i ? '0%' : `${Math.min(100, (elapsed / STORY_MS) * 100)}%` }} />
            </div>
          ))}
        </div>
        <div className="absolute inset-x-3 top-6 flex items-center justify-between text-white">
          <span className="text-xs font-bold uppercase tracking-wider text-gold">{s.category}</span>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-white/10" aria-label="Close stories">
            <X className="h-6 w-6" />
          </button>
        </div>
        {/* Tap zones */}
        <button className="absolute inset-y-16 left-0 w-1/3" onClick={() => go(-1)} aria-label="Previous story" />
        <button className="absolute inset-y-16 right-0 w-2/3" onClick={() => go(1)} aria-label="Next story" />
        <div className="absolute inset-x-0 bottom-0 p-5 pb-8 text-white">
          <h2 className="font-display text-2xl font-extrabold leading-tight">{s.title}</h2>
          {s.summary && <p className="mt-2 text-sm text-white/80">{s.summary}</p>}
          <Link to={`/news/${s.slug}`} onClick={onClose} className="btn-gold relative z-10 mt-4 w-full">
            Read more
          </Link>
        </div>
        <button onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 sm:block" aria-label="Previous">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button onClick={() => go(1)} className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 sm:block" aria-label="Next">
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

/**
 * Renders an article body (paragraphs, "## " headings and pictures). Club and player names become links
 * to their pages, and fantasy words (captain, wildcard...) link to "How to play"; each one once.
 */
export function NewsBody({ body }: { body: string }) {
  const link = useArticleLinker();
  const used = new Set<string>();
  return (
    <div className="space-y-4 text-[17px] leading-relaxed text-ink/85">
      {parseNewsBody(body).map((b, i) =>
        b.type === 'h' ? (
          <h2 key={i} className="pt-2 font-display text-xl font-bold text-ink">
            {b.text}
          </h2>
        ) : b.type === 'img' ? (
          <figure key={i} className="-mx-4 sm:mx-0">
            <img src={newsImageUrl(b.url) ?? ''} alt={b.caption} loading="lazy" className="w-full sm:rounded-2xl" />
            {b.caption && <figcaption className="mt-1.5 px-4 text-xs text-ink/50 sm:px-0">{b.caption}</figcaption>}
          </figure>
        ) : (
          <p key={i}>{link(b.text, used)}</p>
        ),
      )}
    </div>
  );
}
