import { STATUS_BACKGROUNDS, newsImageUrl, timeAgo, useClubs, useNewsAdmin, useOpsStatuses, useStatusAdmin } from '@kiwanja/client';
import clsx from 'clsx';
import { Image as ImageIcon, Play, Trash2, Type, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { ClubCrest, LogoMark } from '../../components/brand';
import { ErrorBox, Field, PageHeader, Spinner } from '../../components/ui';
import { pictureToDataUrl } from './News';

type Kind = 'PHOTO' | 'VIDEO' | 'TEXT';
const KINDS: { kind: Kind; label: string; icon: typeof Type }[] = [
  { kind: 'PHOTO', label: 'Photo', icon: ImageIcon },
  { kind: 'VIDEO', label: 'Video', icon: Play },
  { kind: 'TEXT', label: 'Text', icon: Type },
];

/** Post statuses (photo, video or text) to the circles at the top of the News tab. */
export function OpsStatusesPage() {
  const list = useOpsStatuses();
  const clubs = useClubs();
  const { create, remove } = useStatusAdmin();
  const { upload } = useNewsAdmin();
  const file = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<Kind>('PHOTO');
  const [text, setText] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [background, setBackground] = useState<string>(STATUS_BACKGROUNDS[0]);
  const [clubId, setClubId] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [hours, setHours] = useState(24);
  const reset = () => {
    setText('');
    setMediaUrl('');
    setLinkUrl('');
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    const url = (await upload.mutateAsync(await pictureToDataUrl(f))).url;
    setMediaUrl(url);
  };
  const post = () =>
    create.mutate(
      { kind, text: text || null, mediaUrl: kind === 'TEXT' ? null : mediaUrl || null, background: kind === 'TEXT' ? (background as (typeof STATUS_BACKGROUNDS)[number]) : null, clubId: clubId || null, linkUrl: linkUrl || null, hours },
      { onSuccess: reset },
    );
  const ready = kind === 'TEXT' ? !!text.trim() : !!mediaUrl;
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div>
        <PageHeader title="Statuses" subtitle="Photos, videos and text cards in the circles at the top of the News tab. Each one disappears after the time you pick." />
        <section className="card space-y-4 p-5">
          <div className="flex gap-2">
            {KINDS.map((k) => (
              <button key={k.kind} onClick={() => setKind(k.kind)} className={clsx('flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold ring-1', kind === k.kind ? 'bg-ink text-white ring-ink' : 'bg-white ring-ink/10')}>
                <k.icon className="h-4 w-4" /> {k.label}
              </button>
            ))}
          </div>
          {kind === 'PHOTO' && (
            <Field label="Photo">
              <div className="flex gap-2">
                <input className="input" placeholder="Upload, or paste an https:// link" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value.trim())} />
                <button className="btn-dark shrink-0" type="button" onClick={() => file.current?.click()} disabled={upload.isPending}>
                  {upload.isPending ? <Spinner className="h-4 w-4 text-white" /> : <Upload className="h-4 w-4" />}
                </button>
                <input ref={file} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0]).finally(() => (e.target.value = ''))} />
              </div>
            </Field>
          )}
          {kind === 'VIDEO' && (
            <Field label="Video link" hint="A YouTube link, or an https link to an .mp4 file (short clips work best).">
              <input className="input" placeholder="https://" value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value.trim())} />
            </Field>
          )}
          <Field label={kind === 'TEXT' ? 'Text' : 'Caption (optional)'}>
            <textarea className="input" rows={kind === 'TEXT' ? 4 : 2} maxLength={280} value={text} onChange={(e) => setText(e.target.value)} placeholder={kind === 'TEXT' ? 'Matchday! KCCA FC v Vipers SC, 4pm at Lugogo.' : ''} />
          </Field>
          {kind === 'TEXT' && (
            <Field label="Background">
              <div className="flex gap-2">
                {STATUS_BACKGROUNDS.map((b) => (
                  <button key={b} onClick={() => setBackground(b)} style={{ background: b }} className={clsx('h-9 w-9 rounded-full ring-offset-2', background === b && 'ring-2 ring-gold')} aria-label={`Background ${b}`} />
                ))}
              </div>
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Posted by">
              <select className="input" value={clubId} onChange={(e) => setClubId(e.target.value)}>
                <option value="">The league (UPL)</option>
                {clubs.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Stays up for">
              <select className="input" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
                {[6, 12, 24, 48, 72].map((h) => (
                  <option key={h} value={h}>
                    {h} hours
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Read more link (optional)" hint="An article's web address ending, e.g. 'kcca-win-derby', or a full https link.">
            <input className="input" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value.trim())} />
          </Field>
          <ErrorBox error={create.error ?? upload.error} />
          <button className="btn-primary w-full" disabled={!ready || create.isPending} onClick={post}>
            {create.isPending ? 'Posting…' : 'Post status'}
          </button>
        </section>
      </div>
      <aside>
        <h2 className="mb-3 font-display text-lg font-bold">Preview</h2>
        <div className="relative mx-auto aspect-[9/16] w-full max-w-[280px] overflow-hidden rounded-3xl bg-black shadow-card">
          {kind === 'TEXT' ? (
            <div className="flex h-full items-center justify-center p-6" style={{ background }}>
              <p className="whitespace-pre-line text-center font-display text-2xl font-extrabold text-white">{text || 'Your text'}</p>
            </div>
          ) : mediaUrl && kind === 'PHOTO' ? (
            <img src={newsImageUrl(mediaUrl) ?? ''} alt="" className="h-full w-full object-contain" />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-white/50">{kind === 'VIDEO' ? (mediaUrl ? 'Video ready' : 'Paste a video link') : 'Pick a photo'}</div>
          )}
          {kind !== 'TEXT' && text && <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 p-4 pt-10 text-sm font-semibold text-white">{text}</p>}
        </div>
        <h2 className="mb-2 mt-6 font-display text-lg font-bold">Posted</h2>
        <div className="space-y-2">
          {list.data?.map((s) => (
            <div key={s.id} className={clsx('card flex items-center gap-3 p-2.5', !s.live && 'opacity-50')}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white ring-1 ring-ink/10">{s.club ? <ClubCrest club={s.club} size={30} /> : <LogoMark className="h-8 w-8" />}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{s.text || (s.kind === 'PHOTO' ? 'Photo' : 'Video')}</span>
                <span className="text-xs text-ink/50">
                  {s.kind.toLowerCase()} · {timeAgo(s.createdAt)} · {s.live ? `until ${new Date(s.expiresAt).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}` : 'expired'}
                </span>
              </span>
              <button onClick={() => remove.mutate(s.id)} className="rounded-lg p-2 text-ink/40 hover:bg-clay-50 hover:text-clay" aria-label="Delete status">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          {!list.data?.length && <p className="text-sm text-ink/50">No statuses yet.</p>}
        </div>
      </aside>
    </div>
  );
}
