import { errorMessage, newsImageUrl, sourceSite, timeAgo, useClubs, useNewsAdmin, useNewsImport, useOpsNews, useOpsNewsArticle, type NewsArticle, type NewsSummary } from '@kiwanja/client';
import { NEWS_CATEGORIES, type NewsCategory } from '@kiwanja/core';
import clsx from 'clsx';
import { ArrowLeft, CheckCircle2, ExternalLink, Eye, Globe, Heading2, ImagePlus, Newspaper, Pin, Plus, RefreshCw, Sparkles, Trash2, Upload, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClubCrest } from '../../components/brand';
import { NewsBody, NewsCover, NewsTile } from '../../components/news';
import { Empty, ErrorBox, Field, Loading, Modal, PageHeader, Spinner, Tabs } from '../../components/ui';

/**
 * Shrinks a picture in the browser before upload (longest side 1600px, JPEG), so a phone photo of
 * several MB becomes a few hundred KB. GIFs are sent as they are so animations survive.
 */
export async function pictureToDataUrl(file: File): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Could not read that file'));
    r.readAsDataURL(file);
  });
  if (file.type === 'image/gif') return raw;
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => reject(new Error('That file is not a picture we can read'));
    i.src = raw;
  });
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

interface Draft {
  id?: string;
  title: string;
  summary: string;
  body: string;
  category: NewsCategory;
  coverImageUrl: string;
  videoUrl: string;
  isStory: boolean;
  storyLabel: string;
  featured: boolean;
  clubIds: string[];
  sourceName?: string | null;
  sourceUrl?: string | null;
  status?: 'DRAFT' | 'PUBLISHED';
  slug?: string;
}
const blank: Draft = { title: '', summary: '', body: '', category: 'News', coverImageUrl: '', videoUrl: '', isStory: false, storyLabel: '', featured: false, clubIds: [] };
const fromArticle = (a: NewsArticle): Draft => ({
  id: a.id,
  slug: a.slug,
  status: a.status,
  title: a.title,
  summary: a.summary ?? '',
  body: a.body,
  category: (NEWS_CATEGORIES as readonly string[]).includes(a.category) ? (a.category as NewsCategory) : 'News',
  coverImageUrl: a.coverImageUrl ?? '',
  videoUrl: a.videoUrl ?? '',
  isStory: a.isStory,
  storyLabel: a.storyLabel ?? '',
  featured: a.featured,
  clubIds: a.clubIds ?? [],
  sourceName: a.sourceName,
  sourceUrl: a.sourceUrl,
});

export function OpsNewsPage() {
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  if (editing) return <Editor id={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} onOpen={setEditing} />;
  return <NewsList onOpen={setEditing} />;
}

function NewsList({ onOpen }: { onOpen: (id: string | 'new') => void }) {
  const { data, isLoading, error } = useOpsNews();
  const { generate } = useNewsAdmin();
  const [filter, setFilter] = useState<'all' | 'PUBLISHED' | 'DRAFT'>('all');
  const [gw, setGw] = useState('');
  const rows = (data ?? []).filter((a) => filter === 'all' || a.status === filter);
  const draftFromStats = (kind: 'TEAM_OF_THE_WEEK' | 'PLAYER_OF_THE_WEEK') => generate.mutate({ kind, gameweek: gw ? Number(gw) : undefined }, { onSuccess: (a) => onOpen(a.id) });
  return (
    <div>
      <PageHeader
        title="News"
        subtitle="Write articles and stories for the Latest feed. Fans only see what you publish."
        actions={
          <>
            <Link to="/news" className="btn-ghost">
              <Eye className="h-4 w-4" /> View feed
            </Link>
            <button className="btn-primary" onClick={() => onOpen('new')}>
              <Plus className="h-4 w-4" /> New article
            </button>
          </>
        }
      />
      <ImportPanel />
      <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-[200px] flex-1">
          <div className="flex items-center gap-2 font-display font-bold">
            <Sparkles className="h-4 w-4 text-gold" /> Draft from match stats
          </div>
          <p className="text-xs text-ink/60">Builds a draft from fantasy points. Check it, add a picture, then publish.</p>
        </div>
        <Field label="Gameweek">
          <input className="input w-28" inputMode="numeric" placeholder="Latest" value={gw} onChange={(e) => setGw(e.target.value.replace(/\D/g, ''))} />
        </Field>
        <button className="btn-dark" disabled={generate.isPending} onClick={() => draftFromStats('TEAM_OF_THE_WEEK')}>
          Team of the Week
        </button>
        <button className="btn-dark" disabled={generate.isPending} onClick={() => draftFromStats('PLAYER_OF_THE_WEEK')}>
          Player of the Week
        </button>
        {generate.error && (
          <div className="w-full">
            <ErrorBox error={generate.error} />
          </div>
        )}
      </div>
      <div className="mb-3 w-fit">
        <Tabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: `All (${data?.length ?? 0})` },
            { value: 'PUBLISHED', label: 'Published' },
            { value: 'DRAFT', label: 'Drafts' },
          ]}
        />
      </div>
      <ErrorBox error={error} />
      {isLoading ? (
        <Loading />
      ) : !rows.length ? (
        <div className="card">
          <Empty icon={<Newspaper className="h-10 w-10" />} title="No articles yet">
            Start with a Team of the Week or a match report.
          </Empty>
        </div>
      ) : (
        <div className="card divide-y divide-ink/5">
          {rows.map((a) => (
            <ArticleRow key={a.id} a={a} onOpen={() => onOpen(a.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

function ArticleRow({ a, onOpen }: { a: NewsSummary; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="flex w-full items-center gap-3 p-3 text-left hover:bg-ink/[0.03]">
      <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-ink">
        <NewsCover a={a} label={false} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{a.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink/50">
          <span className={clsx('chip', a.status === 'PUBLISHED' ? 'bg-pitch-50 text-pitch-700' : 'bg-gold-50 text-gold-600')}>{a.status === 'PUBLISHED' ? 'Published' : 'Draft'}</span>
          {a.isStory && <span className="chip bg-sky/10 text-sky">Story</span>}
          {a.sourceUrl && <span className="chip bg-ink/5 text-ink/70">{sourceSite(a.sourceUrl)}</span>}
          {a.featured && <span className="chip bg-ink text-gold">Pinned</span>}
          <span>{a.category}</span>
          <span>· {a.status === 'PUBLISHED' ? `published ${timeAgo(a.publishedAt)}` : `edited ${timeAgo(a.updatedAt)}`}</span>
          {a.author && <span>· {a.author}</span>}
        </div>
      </div>
    </button>
  );
}

function Editor({ id, onDone, onOpen }: { id?: string; onDone: () => void; onOpen: (id: string) => void }) {
  const existing = useOpsNewsArticle(id);
  const { save, remove, upload } = useNewsAdmin();
  const [d, setD] = useState<Draft | null>(id ? null : { ...blank });
  const [preview, setPreview] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saved, setSaved] = useState('');
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const bodyInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (existing.data && (!d || d.id !== existing.data.id)) setD(fromArticle(existing.data));
  }, [existing.data, d]);

  if (id && !d) return existing.error ? <ErrorBox error={existing.error} /> : <Loading />;
  if (!d) return null;
  const set = (patch: Partial<Draft>) => setD({ ...d, ...patch });

  const uploadFile = async (file: File | undefined) => {
    if (!file) return null;
    const dataUrl = await pictureToDataUrl(file);
    return (await upload.mutateAsync(dataUrl)).url;
  };
  const onCover = async (file: File | undefined) => {
    const url = await uploadFile(file).catch(() => null);
    if (url) set({ coverImageUrl: url });
  };
  const insertAtCursor = (text: string) => {
    const el = bodyRef.current;
    const at = el ? el.selectionStart : d.body.length;
    const before = d.body.slice(0, at);
    const after = d.body.slice(at);
    const pad = (s: string) => (s && !s.endsWith('\n\n') ? (s.endsWith('\n') ? '\n' : '\n\n') : '');
    const next = `${before}${pad(before)}${text}\n\n${after.replace(/^\n+/, '')}`;
    set({ body: next });
    requestAnimationFrame(() => el?.focus());
  };
  const onBodyPicture = async (file: File | undefined) => {
    const url = await uploadFile(file).catch(() => null);
    if (url) insertAtCursor(`![Caption](${url})`);
  };

  const submit = (publish?: boolean) =>
    save.mutate(
      {
        id: d.id,
        title: d.title,
        summary: d.summary || null,
        body: d.body,
        category: d.category,
        coverImageUrl: d.coverImageUrl || null,
        videoUrl: d.videoUrl || null,
        isStory: d.isStory,
        storyLabel: d.storyLabel || null,
        featured: d.featured,
        clubIds: d.clubIds,
        publish,
      },
      {
        onSuccess: (a) => {
          setD(fromArticle(a));
          setSaved(publish === true ? 'Published' : publish === false ? 'Moved back to drafts' : 'Saved');
          setTimeout(() => setSaved(''), 2500);
          if (!d.id) onOpen(a.id);
        },
      },
    );

  const isPublished = d.status === 'PUBLISHED';
  const previewArticle: NewsSummary = {
    id: d.id ?? 'preview',
    slug: d.slug ?? 'preview',
    title: d.title || 'Your headline',
    summary: d.summary || null,
    category: d.category,
    coverImageUrl: d.coverImageUrl || null,
    videoUrl: d.videoUrl || null,
    isStory: d.isStory,
    storyLabel: d.storyLabel || null,
    featured: d.featured,
    clubIds: d.clubIds,
    sourceName: d.sourceName ?? null,
    sourceUrl: d.sourceUrl ?? null,
    status: d.status ?? 'DRAFT',
    publishedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    readingMinutes: 1,
    author: null,
  };
  const busy = save.isPending || upload.isPending;

  return (
    <div>
      <button onClick={onDone} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-pitch">
        <ArrowLeft className="h-4 w-4" /> All news
      </button>
      <PageHeader
        title={d.id ? 'Edit article' : 'New article'}
        subtitle={isPublished ? <span className="chip bg-pitch-50 text-pitch-700">Published · live in the app</span> : <span className="chip bg-gold-50 text-gold-600">Draft · only staff can see it</span>}
        actions={
          <>
            {saved && <span className="self-center text-sm font-semibold text-pitch">{saved} ✓</span>}
            <button className="btn-ghost" onClick={() => setPreview(true)}>
              <Eye className="h-4 w-4" /> Preview
            </button>
            {isPublished ? (
              <>
                <button className="btn-ghost" disabled={busy} onClick={() => submit(false)}>
                  Unpublish
                </button>
                <button className="btn-primary" disabled={busy} onClick={() => submit()}>
                  Update
                </button>
              </>
            ) : (
              <>
                <button className="btn-ghost" disabled={busy} onClick={() => submit()}>
                  Save draft
                </button>
                <button className="btn-primary" disabled={busy} onClick={() => submit(true)}>
                  Publish
                </button>
              </>
            )}
          </>
        }
      />
      <ErrorBox error={save.error ?? upload.error} />
      <div className="mt-3 grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="card space-y-4 p-4 md:p-5">
          {d.sourceUrl && (
            <a href={d.sourceUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-xl bg-sky/10 px-3 py-2 text-sm text-sky">
              <Globe className="h-4 w-4 shrink-0" />
              <span className="min-w-0 flex-1">
                Imported from <b>{d.sourceName}</b>. Fans see the headline, summary and picture with a link to the full story on {sourceSite(d.sourceUrl)}.
              </span>
              <ExternalLink className="h-4 w-4 shrink-0" />
            </a>
          )}
          <Field label="Headline">
            <input className="input font-display text-lg font-bold" maxLength={140} placeholder="e.g. Okello's hat-trick sinks Villa" value={d.title} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Section">
              <select className="input" value={d.category} onChange={(e) => set({ category: e.target.value as NewsCategory })}>
                {NEWS_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Cover picture">
              <div className="flex gap-2">
                <input className="input" placeholder="Upload, or paste an https:// link" value={d.coverImageUrl} onChange={(e) => set({ coverImageUrl: e.target.value.trim() })} />
                <button className="btn-dark shrink-0" type="button" onClick={() => coverInput.current?.click()} disabled={upload.isPending}>
                  {upload.isPending ? <Spinner className="h-4 w-4 text-white" /> : <Upload className="h-4 w-4" />}
                </button>
                <input ref={coverInput} type="file" accept="image/*" hidden onChange={(e) => onCover(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
              </div>
            </Field>
          </div>
          {d.coverImageUrl && (
            <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-ink">
              <img src={newsImageUrl(d.coverImageUrl) ?? ''} alt="" className="h-full w-full object-cover" />
              <button className="absolute right-2 top-2 rounded-full bg-ink/70 p-1.5 text-white" onClick={() => set({ coverImageUrl: '' })} aria-label="Remove cover">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
          <Field label="Video (optional)" hint="A YouTube link or an https link to an .mp4 file. Articles with a video show in Highlights and the video archive.">
            <input className="input" placeholder="https://www.youtube.com/watch?v=..." value={d.videoUrl} onChange={(e) => set({ videoUrl: e.target.value.trim() })} />
          </Field>
          <Field label="Summary" hint="One or two sentences shown on cards and in stories.">
            <textarea className="input" rows={2} maxLength={300} value={d.summary} onChange={(e) => set({ summary: e.target.value })} />
          </Field>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="label mb-0">Article</span>
              <div className="flex gap-1">
                <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={() => insertAtCursor('## Heading')}>
                  <Heading2 className="h-4 w-4" /> Heading
                </button>
                <button type="button" className="btn-ghost px-2.5 py-1.5 text-xs" onClick={() => bodyInput.current?.click()} disabled={upload.isPending}>
                  <ImagePlus className="h-4 w-4" /> Picture
                </button>
                <input ref={bodyInput} type="file" accept="image/*" hidden onChange={(e) => onBodyPicture(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
              </div>
            </div>
            <textarea ref={bodyRef} className="input min-h-[320px] font-[inherit] leading-relaxed" value={d.body} onChange={(e) => set({ body: e.target.value })} placeholder={'Write the article here.\n\nLeave a blank line between paragraphs.'} />
            <p className="mt-1 text-xs text-ink/50">
              Blank line = new paragraph. <code>## Text</code> = sub-heading. Pictures appear as <code>![Caption](link)</code>: change "Caption" to describe the picture.
            </p>
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card space-y-3 p-4">
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-pitch" checked={d.isStory} onChange={(e) => set({ isStory: e.target.checked })} />
              <span>
                <span className="block text-sm font-semibold">Show in stories</span>
                <span className="block text-xs text-ink/50">A circle in the carousel at the top of the feed.</span>
              </span>
            </label>
            {d.isStory && (
              <Field label="Story caption" hint="Short, like “OKELLO WINS 🌟”.">
                <input className="input" maxLength={40} placeholder={d.title.slice(0, 28)} value={d.storyLabel} onChange={(e) => set({ storyLabel: e.target.value })} />
              </Field>
            )}
            <label className="flex items-start gap-3">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-pitch" checked={d.featured} onChange={(e) => set({ featured: e.target.checked })} />
              <span>
                <span className="flex items-center gap-1 text-sm font-semibold">
                  <Pin className="h-3.5 w-3.5" /> Pin as top story
                </span>
                <span className="block text-xs text-ink/50">The big picture at the top of News. Pinning this unpins any other.</span>
              </span>
            </label>
          </div>
          <ClubPicker value={d.clubIds} onChange={(clubIds) => set({ clubIds })} />
          <div className="card p-4">
            <div className="label">Card preview</div>
            <NewsTile a={previewArticle} className="pointer-events-none mx-auto mt-2 max-w-[220px]" />
          </div>
          {d.id && (
            <button className="btn w-full text-clay hover:bg-clay-50" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" /> Delete article
            </button>
          )}
        </aside>
      </div>

      <Modal open={preview} onClose={() => setPreview(false)} title="Preview" wide>
        <div className="text-xs font-bold uppercase tracking-wider text-pitch">{d.category}</div>
        <h1 className="mt-1 font-display text-3xl font-extrabold leading-tight">{d.title || 'Your headline'}</h1>
        {d.summary && <p className="mt-2 text-lg text-ink/70">{d.summary}</p>}
        {d.coverImageUrl && <img src={newsImageUrl(d.coverImageUrl) ?? ''} alt="" className="mt-4 w-full rounded-2xl" />}
        <div className="mt-5">
          <NewsBody body={d.body} />
        </div>
      </Modal>
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this article?">
        <p className="text-sm text-ink/70">“{d.title}” will be removed from the app for everyone. This cannot be undone.</p>
        <ErrorBox error={remove.error ? errorMessage(remove.error) : null} />
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setConfirmDelete(false)}>
            Cancel
          </button>
          <button className="btn-danger" disabled={remove.isPending} onClick={() => remove.mutate(d.id!, { onSuccess: onDone })}>
            Delete
          </button>
        </div>
      </Modal>
    </div>
  );
}

/** Which clubs the article is about: it then shows under those clubs' news. */
function ClubPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const { data: clubs } = useClubs();
  return (
    <div className="card p-4">
      <div className="label">Clubs in this story</div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {clubs?.map((c) => {
          const on = value.includes(c.id);
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onChange(on ? value.filter((x) => x !== c.id) : [...value, c.id])}
              className={clsx('flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2 text-xs font-semibold ring-1 transition', on ? 'bg-pitch text-white ring-pitch' : 'bg-white text-ink/70 ring-ink/10 hover:ring-ink/30')}
              title={c.name}
            >
              <ClubCrest club={c} size={20} /> {c.shortName}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Automatic news from upl.co.ug and fufa.co.ug. */
function ImportPanel() {
  const { data } = useNewsImport();
  const { saveImport, runImport } = useNewsAdmin();
  if (!data) return null;
  const save = (patch: Partial<Pick<typeof data, 'enabled' | 'autoPublish' | 'sources'>>) => saveImport.mutate({ enabled: data.enabled, autoPublish: data.autoPublish, sources: data.sources, ...patch });
  const results = runImport.data?.results ?? data.lastRun?.results;
  return (
    <div className="card mb-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[220px] flex-1">
          <div className="flex items-center gap-2 font-display font-bold">
            <Globe className="h-4 w-4 text-pitch" /> News from the official websites
          </div>
          <p className="text-xs text-ink/60">Checks every 20 minutes and brings in each new headline, summary and picture, credited and linked to the full story.</p>
        </div>
        <button className="btn-dark" disabled={runImport.isPending || !Object.values(data.sources).some(Boolean)} onClick={() => runImport.mutate()}>
          <RefreshCw className={clsx('h-4 w-4', runImport.isPending && 'animate-spin')} /> Check now
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" className="h-4 w-4 accent-pitch" checked={data.enabled} onChange={(e) => save({ enabled: e.target.checked })} /> Import automatically
        </label>
        {data.available.map((s) => (
          <label key={s.key} className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-pitch" checked={data.sources[s.key]} onChange={(e) => save({ sources: { ...data.sources, [s.key]: e.target.checked } })} /> {s.site}
          </label>
        ))}
        <label className="flex items-center gap-2">
          <span className="text-ink/60">New stories:</span>
          <select className="input w-auto py-1.5" value={data.autoPublish ? 'publish' : 'draft'} onChange={(e) => save({ autoPublish: e.target.value === 'publish' })}>
            <option value="publish">Publish straight away</option>
            <option value="draft">Wait as drafts for me to check</option>
          </select>
        </label>
      </div>
      {results && (
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {results.map((r) => (
            <span key={r.source} className={clsx('chip py-1', r.ok ? 'bg-win-50 text-win-700' : 'bg-clay-50 text-clay-600')} title={r.error}>
              {r.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
              {r.source}: {r.ok ? `${r.imported} new` : `couldn't reach the site`}
            </span>
          ))}
          {data.lastRun && <span className="self-center text-ink/50">Last checked {timeAgo(runImport.data ? new Date().toISOString() : data.lastRun.at)}</span>}
        </div>
      )}
      <ErrorBox error={saveImport.error ?? runImport.error} />
    </div>
  );
}
