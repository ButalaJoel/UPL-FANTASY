import { buildRuleSections } from '@kiwanja/client';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Loading, PageHeader } from '../../components/ui';
import { useMeta } from '../../hooks/data';

/** "How to play": the fantasy rules in plain words, from the live game settings. Articles link here. */
export function RulesPage() {
  const { data: meta } = useMeta();
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash || !meta) return;
    const el = document.getElementById(hash.slice(1));
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.add('ring-2', 'ring-gold');
      const t = setTimeout(() => el.classList.remove('ring-2', 'ring-gold'), 2200);
      return () => clearTimeout(t);
    }
  }, [hash, meta]);
  if (!meta) return <Loading />;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="How to play" subtitle="UPL Fantasy rules in plain words. They follow the game's live settings." />
      <div className="space-y-4">
        {buildRuleSections(meta.rules).map((s) => (
          <section key={s.id} id={s.id} className="card scroll-mt-24 p-5 transition">
            <h2 className="font-display text-lg font-bold">{s.title}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-ink/75">
              {s.lines.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
