import {
  BRAND,
  buildEntityIndex,
  groupSeen,
  linkText,
  newsImageUrl,
  parseVideoUrl,
  PARTNERS,
  sourceSite,
  STATS_PROVIDER,
  statusSeenKey,
  storyCaption,
  timeAgo,
  useClubs,
  usePlayers,
  type LinkTarget,
  type NewsSummary,
  type StatusGroup,
  type StatusItem,
} from '@kiwanja/client';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, ExternalLink, Play, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ClubCrest, LogoMark } from './brand';
import { NewsCover, StoryViewer } from './news';

/** "Stats by NOVA STATS": the stats partner credit, top right of the News tab. */
export function StatsProviderBadge({ light }: { light?: boolean }) {
  return (
    <Link to="/data" className={clsx('flex flex-col items-end leading-none', light ? 'text-white' : 'text-ink')} title="How our data is collected">
      <span className={clsx('text-[9px] font-semibold uppercase tracking-[0.2em]', light ? 'text-white/60' : 'text-ink/50')}>{STATS_PROVIDER.label}</span>
      <span className="mt-0.5 flex items-center gap-1 whitespace-nowrap font-display text-sm font-extrabold tracking-[0.12em]">
        <span className="inline-block h-2.5 w-2.5 rotate-45 rounded-[3px] bg-gold" />
        {STATS_PROVIDER.name}
      </span>
    </Link>
  );
}

// ---------- Statuses ----------

function readSeen(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(statusSeenKey) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
function saveSeen(seen: Set<string>) {
  try {
    localStorage.setItem(statusSeenKey, JSON.stringify([...seen].slice(-400)));
  } catch {
    /* private mode */
  }
}

function GroupAvatar({ g, size = 64 }: { g: Pick<StatusGroup, 'club' | 'id'>; size?: number }) {
  if (g.club) return <ClubCrest club={g.club} size={size * 0.8} />;
  return <LogoMark className="h-[80%] w-[80%]" />;
}

/**
 * Status circles: one per poster (the league, then clubs), then the editors' story articles.
 * A coloured ring means there is something new; grey means you have seen it all.
 */
export function StatusRow({ groups, stories }: { groups: StatusGroup[] | undefined; stories: NewsSummary[] | undefined }) {
  const [seen, setSeen] = useState(readSeen);
  const [open, setOpen] = useState<number | null>(null);
  const [story, setStory] = useState<number | null>(null);
  const list = groups ?? [];
  const markSeen = useCallback((id: string) => {
    setSeen((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev).add(id);
      saveSeen(next);
      return next;
    });
  }, []);
  if (!list.length && !stories?.length) return null;
  const ring = (fresh: boolean) => (fresh ? 'bg-gradient-to-tr from-gold via-gold to-pitch' : 'bg-ink/15');
  return (
    <>
      <div className="scrollbar-none -mx-4 flex gap-4 overflow-x-auto px-4 pb-1">
        {list.map((g, i) => (
          <button key={g.id} onClick={() => setOpen(i)} className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 text-center">
            <span className={clsx('rounded-full p-[3px]', ring(!groupSeen(g, seen)))}>
              <span className="flex h-[66px] w-[66px] items-center justify-center overflow-hidden rounded-full bg-white ring-[3px] ring-paper">
                <GroupAvatar g={g} />
              </span>
            </span>
            <span className="line-clamp-1 w-full text-xs font-bold">{g.club?.shortName ?? g.name}</span>
          </button>
        ))}
        {stories?.map((s, i) => (
          <button key={s.id} onClick={() => setStory(i)} className="flex w-[76px] shrink-0 flex-col items-center gap-1.5 text-center">
            <span className={clsx('rounded-full p-[3px]', ring(!seen.has(s.id)))}>
              <span className="block h-[66px] w-[66px] overflow-hidden rounded-full bg-ink ring-[3px] ring-paper">
                <NewsCover a={s} label={false} />
              </span>
            </span>
            <span className="line-clamp-2 text-xs font-bold leading-tight">{storyCaption(s)}</span>
          </button>
        ))}
      </div>
      {open !== null && createPortal(<StatusViewer groups={list} start={open} onSeen={markSeen} onClose={() => setOpen(null)} />, document.body)}
      {story !== null &&
        createPortal(
          <StoryViewer
            stories={stories!}
            start={story}
            onClose={() => {
              stories!.forEach((s) => markSeen(s.id));
              setStory(null);
            }}
          />,
          document.body,
        )}
    </>
  );
}

const PHOTO_MS = 5000;
const TEXT_MS = 6000;

/** Full-screen statuses, like social apps: progress bars, tap to skip, hold to pause, videos play to the end. */
export function StatusViewer({ groups, start, onClose, onSeen }: { groups: StatusGroup[]; start: number; onClose: () => void; onSeen: (id: string) => void }) {
  const [gi, setGi] = useState(start);
  const [ii, setIi] = useState(() => Math.max(0, groups[start].items.findIndex((x) => !readSeen().has(x.id))));
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [duration, setDuration] = useState(PHOTO_MS);
  const g = groups[gi];
  const item = g.items[ii];
  const go = useCallback(
    (d: number) => {
      setElapsed(0);
      if (d > 0) {
        if (ii + 1 < g.items.length) setIi(ii + 1);
        else if (gi + 1 < groups.length) {
          setGi(gi + 1);
          setIi(0);
        } else onClose();
      } else if (ii > 0) setIi(ii - 1);
      else if (gi > 0) {
        setGi(gi - 1);
        setIi(groups[gi - 1].items.length - 1);
      }
    },
    [gi, ii, g.items.length, groups, onClose],
  );
  useEffect(() => {
    onSeen(item.id);
    setDuration(item.kind === 'TEXT' ? TEXT_MS : PHOTO_MS);
  }, [item.id, item.kind, onSeen]);
  useEffect(() => {
    if (paused || item.kind === 'VIDEO') return;
    const t = setInterval(() => setElapsed((e) => e + 100), 100);
    return () => clearInterval(t);
  }, [paused, item.id, item.kind]);
  useEffect(() => {
    if (item.kind !== 'VIDEO' && elapsed >= duration) go(1);
  }, [elapsed, duration, go, item.kind]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [go, onClose]);
  const video = item.kind === 'VIDEO' ? parseVideoUrl(item.mediaUrl) : null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/95" role="dialog" aria-modal aria-label={`${g.name} status`}>
      <div className="relative h-full w-full max-w-md overflow-hidden bg-black sm:h-[92vh] sm:rounded-3xl" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        {item.kind === 'TEXT' ? (
          <div className="absolute inset-0 flex items-center justify-center p-8" style={{ background: item.background ?? '#0E65AC' }}>
            <p className="whitespace-pre-line text-center font-display text-3xl font-extrabold leading-tight text-white">{item.text}</p>
          </div>
        ) : item.kind === 'PHOTO' ? (
          <img src={newsImageUrl(item.mediaUrl) ?? ''} alt="" className="absolute inset-0 h-full w-full object-contain" />
        ) : video?.type === 'youtube' ? (
          <iframe title="Video" src={`${video.embedUrl}&autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen className="absolute inset-0 h-full w-full" />
        ) : (
          <video key={item.id} src={item.mediaUrl ?? ''} autoPlay playsInline controls={false} className="absolute inset-0 h-full w-full object-contain" onEnded={() => go(1)} onTimeUpdate={(e) => setElapsed((e.currentTarget.currentTime / (e.currentTarget.duration || 1)) * duration)} />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/60 to-transparent" />
        <div className="absolute inset-x-3 top-3 flex gap-1">
          {g.items.map((x, j) => (
            <div key={x.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              <div className="h-full bg-white" style={{ width: j < ii ? '100%' : j > ii ? '0%' : item.kind === 'VIDEO' && video?.type === 'youtube' ? '100%' : `${Math.min(100, (elapsed / duration) * 100)}%` }} />
            </div>
          ))}
        </div>
        <div className="absolute inset-x-3 top-6 flex items-center gap-2 text-white">
          <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-white">
            <GroupAvatar g={g} size={36} />
          </span>
          <span className="flex-1 text-sm font-bold">
            {g.name} <span className="font-normal text-white/60">· {timeAgo(item.createdAt)}</span>
          </span>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-white/10" aria-label="Close">
            <X className="h-6 w-6" />
          </button>
        </div>
        {item.kind !== 'VIDEO' || video?.type !== 'youtube' ? (
          <>
            <button className="absolute inset-y-20 left-0 w-1/3" onClick={() => go(-1)} aria-label="Previous" />
            <button className="absolute inset-y-20 right-0 w-2/3" onClick={() => go(1)} aria-label="Next" />
          </>
        ) : (
          <button onClick={() => go(1)} className="absolute bottom-24 right-4 z-10 rounded-full bg-white/20 px-4 py-2 text-sm font-bold text-white">
            Next
          </button>
        )}
        {(item.kind !== 'TEXT' && item.text) || item.linkUrl ? (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-5 pb-8 pt-16 text-white">
            {item.kind !== 'TEXT' && item.text && <p className="text-base font-semibold">{item.text}</p>}
            {item.linkUrl && <StatusLink url={item.linkUrl} onClick={onClose} />}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function StatusLink({ url, onClick }: { url: string; onClick: () => void }) {
  if (/^https?:\/\//.test(url))
    return (
      <a href={url} target="_blank" rel="noreferrer" className="btn-gold relative z-10 mt-3 w-full">
        Open link <ExternalLink className="h-4 w-4" />
      </a>
    );
  return (
    <Link to={url.startsWith('/') ? url : `/news/${url}`} onClick={onClick} className="btn-gold relative z-10 mt-3 w-full">
      Read more
    </Link>
  );
}

// ---------- Hero slider ----------

/** The big picture slider under the statuses: the top stories, changing every few seconds. */
export function HeroSlider({ items }: { items: NewsSummary[] }) {
  const [i, setI] = useState(0);
  const [hover, setHover] = useState(false);
  const n = items.length;
  useEffect(() => {
    if (n < 2 || hover) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 6000);
    return () => clearInterval(t);
  }, [n, hover]);
  const touch = useRef<number | null>(null);
  if (!n) return null;
  const a = items[Math.min(i, n - 1)];
  return (
    <section
      className="relative overflow-hidden rounded-3xl bg-ink shadow-card"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 40) setI((x) => (x + (dx < 0 ? 1 : -1) + n) % n);
        touch.current = null;
      }}
    >
      <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${i * 100}%)` }}>
        {items.map((x) => (
          <Link key={x.id} to={`/news/${x.slug}`} className="relative block w-full shrink-0" tabIndex={x.id === a.id ? 0 : -1} aria-hidden={x.id !== a.id}>
            <div className="aspect-[4/3] w-full sm:aspect-[16/9] md:aspect-[21/9]">
              <NewsCover a={x} label={false} />
            </div>
            {x.videoUrl && (
              <span className="absolute left-4 top-4 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-bold text-white">
                <Play className="h-3.5 w-3.5 fill-white" /> Video
              </span>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/80 to-transparent p-5 pb-10 pt-20 md:p-8 md:pb-12">
              <div className="text-xs font-bold uppercase tracking-wider text-gold">
                {x.category}
                {x.sourceUrl && <span className="text-white/60"> · {sourceSite(x.sourceUrl)}</span>}
              </div>
              <h2 className="mt-1 line-clamp-3 max-w-3xl font-display text-2xl font-extrabold leading-tight text-white md:text-4xl">{x.title}</h2>
            </div>
          </Link>
        ))}
      </div>
      {n > 1 && (
        <>
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5">
            {items.map((x, j) => (
              <button key={x.id} onClick={() => setI(j)} aria-label={`Story ${j + 1}`} className={clsx('h-1.5 rounded-full transition-all', j === i ? 'w-6 bg-gold' : 'w-1.5 bg-white/50')} />
            ))}
          </div>
          <button onClick={() => setI((i - 1 + n) % n)} className="absolute left-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/60 md:block" aria-label="Previous story">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button onClick={() => setI((i + 1) % n)} className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-black/40 p-2 text-white hover:bg-black/60 md:block" aria-label="Next story">
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      )}
    </section>
  );
}

// ---------- Small cards and sections ----------

/** Compact news card for the grid under the slider. */
export function NewsCard({ a }: { a: NewsSummary }) {
  return (
    <Link to={`/news/${a.slug}`} className="group overflow-hidden rounded-2xl bg-white shadow-card ring-1 ring-ink/5">
      <div className="relative aspect-[16/10] overflow-hidden bg-ink">
        <div className="h-full w-full transition duration-300 group-hover:scale-[1.04]">
          <NewsCover a={a} label={false} />
        </div>
        {a.videoUrl && (
          <span className="absolute bottom-2 left-2 flex h-8 w-8 items-center justify-center rounded-full bg-gold text-ink">
            <Play className="h-4 w-4 fill-ink" />
          </span>
        )}
      </div>
      <div className="p-3">
        <div className="text-[10px] font-bold uppercase tracking-wider text-pitch">{a.category}</div>
        <div className="mt-0.5 line-clamp-3 font-display text-sm font-bold leading-snug group-hover:underline">{a.title}</div>
        <div className="mt-1.5 text-[11px] text-ink/45">{timeAgo(a.publishedAt)}</div>
      </div>
    </Link>
  );
}

/** A section of the News tab with a heading and an optional "See all" link. */
export function HubSection({ title, kicker, to, action = 'See all', children, dark }: { title: string; kicker?: string; to?: string; action?: string; children: ReactNode; dark?: boolean }) {
  return (
    <section className={clsx(dark && 'fame-bg -mx-4 rounded-none px-4 py-6 text-white sm:mx-0 sm:rounded-3xl sm:px-6')}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          {kicker && <div className={clsx('text-[11px] font-bold uppercase tracking-[0.18em]', dark ? 'text-gold' : 'text-pitch')}>{kicker}</div>}
          <h2 className="font-display text-xl font-extrabold">{title}</h2>
        </div>
        {to && (
          <Link to={to} className={clsx('shrink-0 text-sm font-semibold', dark ? 'text-gold' : 'text-pitch')}>
            {action}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

/** Placeholder for a section the media team fills from Data Ops. */
export function HubEmpty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-ink/15 bg-white/60 px-4 py-6 text-center text-sm text-ink/50">{children}</div>;
}

export function CardStrip({ items }: { items: NewsSummary[] }) {
  return (
    <div className="scrollbar-none -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
      {items.map((a) => (
        <div key={a.id} className="w-[62vw] max-w-[260px] shrink-0 snap-start">
          <NewsCard a={a} />
        </div>
      ))}
    </div>
  );
}

// ---------- Video ----------

/** Plays an article's video: YouTube in an embedded player, files in the browser's player. */
export function VideoPlayer({ url, poster }: { url: string; poster?: string | null }) {
  const v = parseVideoUrl(url);
  if (!v) return null;
  return (
    <div className="overflow-hidden rounded-2xl bg-black">
      {v.type === 'youtube' ? (
        <iframe title="Video" src={v.embedUrl} allow="encrypted-media; picture-in-picture" allowFullScreen className="aspect-video w-full" />
      ) : (
        <video src={v.url} poster={newsImageUrl(poster) ?? undefined} controls playsInline className="aspect-video w-full" />
      )}
    </div>
  );
}

/** Video card: picture (or YouTube thumbnail) with a play button. */
export function VideoCard({ a, big }: { a: NewsSummary; big?: boolean }) {
  const v = parseVideoUrl(a.videoUrl);
  const thumb = newsImageUrl(a.coverImageUrl) ?? (v?.type === 'youtube' ? v.thumbUrl : null);
  return (
    <Link to={`/news/${a.slug}`} className="group block">
      <div className={clsx('relative overflow-hidden rounded-2xl bg-ink', big ? 'aspect-video' : 'aspect-video')}>
        {thumb ? <img src={thumb} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <NewsCover a={a} label={false} />}
        <span className={clsx('absolute flex items-center justify-center rounded-full bg-gold text-ink shadow-lg', big ? 'bottom-4 left-4 h-14 w-14' : 'bottom-2 left-2 h-9 w-9')}>
          <Play className={clsx('fill-ink', big ? 'h-6 w-6' : 'h-4 w-4')} />
        </span>
      </div>
      <div className={clsx('mt-2 line-clamp-2 font-display font-bold leading-snug group-hover:underline', big ? 'text-lg' : 'text-sm')}>{a.title}</div>
    </Link>
  );
}

// ---------- Links inside articles ----------

const targetHref = (t: LinkTarget) => (t.kind === 'club' ? `/clubs/${t.id}` : t.kind === 'player' ? `/players/${t.id}` : `/rules#${t.id}`);

/** Article text where club names, player names and fantasy rule words become links. */
export function useArticleLinker() {
  const clubs = useClubs();
  const players = usePlayers();
  const index = useMemo(() => buildEntityIndex(clubs.data ?? [], players.data?.players ?? []), [clubs.data, players.data]);
  return useCallback(
    (text: string, used: Set<string>) =>
      linkText(text, index, used).map((s, i) =>
        s.link ? (
          <Link key={i} to={targetHref(s.link)} className={clsx('font-semibold underline decoration-2 underline-offset-2', s.link.kind === 'rule' ? 'text-gold-600 decoration-gold/40' : 'text-pitch decoration-pitch/30')}>
            {s.text}
          </Link>
        ) : (
          <span key={i}>{s.text}</span>
        ),
      ),
    [index],
  );
}

// ---------- Partners ----------

const PARTNER_LOGO: Record<string, string | null> = { startimes: null, fufa: '/brand/fufa.png', upl: BRAND.logoWeb };

export function PartnersStrip() {
  return (
    <div className="grid grid-cols-3 gap-3">
      {PARTNERS.map((p) => (
        <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="card flex flex-col items-center gap-2 p-4 text-center transition hover:ring-pitch/40">
          <span className="flex h-16 items-center justify-center">
            {PARTNER_LOGO[p.id] ? (
              <img src={PARTNER_LOGO[p.id]!} alt={p.name} className="h-16 w-16 object-contain" />
            ) : (
              <span className="font-display text-xl font-extrabold tracking-tight text-gold">
                Star<span className="text-pitch">Times</span>
              </span>
            )}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-ink/45">{p.role}</span>
          <span className="text-xs font-semibold">{p.name}</span>
        </a>
      ))}
    </div>
  );
}

export function FameCard({ title, name, detail, club, to }: { title: string; name: string; detail: string; club?: { shortName: string; primaryColor: string; secondaryColor: string } | null; to?: string }) {
  const body = (
    <>
      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-gold">{title}</div>
      <div className="mt-2 flex items-center gap-2">
        {club && <ClubCrest club={club} size={30} />}
        <div className="min-w-0">
          <div className="line-clamp-2 font-display text-base font-extrabold leading-tight text-white">{name}</div>
          <div className="text-xs text-white/60">{detail}</div>
        </div>
      </div>
    </>
  );
  return to ? (
    <Link to={to} className="block rounded-2xl bg-white/10 p-4 ring-1 ring-white/10 transition hover:bg-white/15">
      {body}
    </Link>
  ) : (
    <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/10">{body}</div>
  );
}
export { targetHref };
export type { StatusItem };
