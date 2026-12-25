import { shareTargets, type ShareItem } from '@kiwanja/client';
import clsx from 'clsx';
import { Check, Link2, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/** Phones open their own share sheet. Computers get a small menu: WhatsApp, Facebook, X or copy the link. */
export function ShareButton({ item, light, className, label = 'Share' }: { item: ShareItem; light?: boolean; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const share = async () => {
    setCopied(null);
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share(item);
      } catch (e) {
        // Closing the sheet is not an error; anything else falls back to the menu.
        if ((e as Error).name !== 'AbortError') setOpen(true);
      }
    } else setOpen((o) => !o);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopied('yes');
    } catch {
      setCopied('failed');
    }
  };
  const row = 'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-ink/5';
  return (
    <div ref={box} className={clsx('relative inline-block', className)}>
      <button
        type="button"
        onClick={share}
        aria-haspopup="menu"
        aria-expanded={open}
        className={clsx('inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold transition', light ? 'bg-white/15 text-white ring-1 ring-white/40 hover:bg-white/25' : 'bg-ink/5 text-ink hover:bg-ink/10')}
      >
        <Share2 className="h-4 w-4" /> {label}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl bg-white p-1.5 text-ink shadow-2xl ring-1 ring-ink/10">
          {shareTargets(item).map((t) => (
            <a key={t.key} role="menuitem" href={t.href} target="_blank" rel="noreferrer" className={row} onClick={() => setOpen(false)}>
              {t.label}
            </a>
          ))}
          <button type="button" role="menuitem" onClick={copy} className={row}>
            {copied === 'yes' ? <Check className="h-4 w-4 text-win" /> : <Link2 className="h-4 w-4" />}
            {copied === 'yes' ? 'Link copied' : 'Copy link'}
          </button>
          {copied === 'failed' && <input readOnly aria-label="Link to copy" className="input mt-1 text-xs" value={item.url} onFocus={(e) => e.target.select()} />}
        </div>
      )}
    </div>
  );
}
