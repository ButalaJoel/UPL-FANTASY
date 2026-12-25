import { BRAND, COOKIE_POLICY, DEVICE_STORAGE, LEGAL, PREFERENCE_KEYS, PRIVACY_POLICY, authApi, errorMessage, type LegalSection } from '@kiwanja/client';
import { Cookie, Download, FileText, ShieldCheck, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Modal, PageHeader } from '../../components/ui';
import { useAuth } from '../../hooks/auth';

function DraftNote() {
  return (
    <p className="mb-4 rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-xs text-ink/70">
      <b>{LEGAL.status}.</b> Last updated {LEGAL.updated}.
    </p>
  );
}

function Sections({ sections }: { sections: LegalSection[] }) {
  return (
    <div className="space-y-4">
      {sections.map((s) => (
        <section key={s.id} id={s.id} className="card scroll-mt-24 p-5">
          <h2 className="font-display text-lg font-bold">{s.heading}</h2>
          {s.paragraphs?.map((p) => (
            <p key={p} className="mt-2 text-sm leading-relaxed text-ink/75">{p}</p>
          ))}
          {s.bullets && (
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink/75">
              {s.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
          {s.email && (
            <a href={`mailto:${s.email}`} className="mt-2 inline-block text-sm font-semibold text-pitch">{s.email}</a>
          )}
        </section>
      ))}
    </div>
  );
}

function StorageTable() {
  return (
    <section className="card overflow-x-auto p-5">
      <h2 className="mb-2 font-display text-lg font-bold">Everything we keep on your device</h2>
      <table className="table text-sm">
        <thead>
          <tr>
            <th>Name</th>
            <th>Type</th>
            <th>Where</th>
            <th>What it does</th>
            <th>How long</th>
          </tr>
        </thead>
        <tbody>
          {DEVICE_STORAGE.map((s) => (
            <tr key={s.name}>
              <td className="whitespace-nowrap font-mono text-xs">{s.name}</td>
              <td>{s.kind}</td>
              <td className="whitespace-nowrap">{s.where}</td>
              <td className="min-w-[14rem] text-ink/70">{s.purpose}</td>
              <td className="whitespace-nowrap text-ink/70">{s.lasts}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-ink/50">Cookies used: none.</p>
    </section>
  );
}

function PolicyLinks({ current }: { current: 'privacy' | 'cookies' | 'settings' }) {
  const links: { key: typeof current; to: string; label: string }[] = [
    { key: 'privacy', to: LEGAL.privacyPath, label: 'Privacy Policy' },
    { key: 'cookies', to: LEGAL.cookiesPath, label: 'Cookie Policy' },
    { key: 'settings', to: LEGAL.settingsPath, label: 'Privacy settings' },
  ];
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {links.map((l) => (
        <Link key={l.key} to={l.to} className={l.key === current ? 'rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white' : 'rounded-full bg-ink/5 px-3 py-1 text-xs font-semibold text-ink/70 hover:bg-ink/10'}>
          {l.label}
        </Link>
      ))}
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Privacy Policy" subtitle={`How ${BRAND.name} collects, uses and protects your personal data.`} />
      <PolicyLinks current="privacy" />
      <DraftNote />
      <Sections sections={PRIVACY_POLICY} />
    </div>
  );
}

export function CookiePolicyPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Cookie Policy" subtitle="What the app keeps on your device, and why there is no cookie banner." />
      <PolicyLinks current="cookies" />
      <DraftNote />
      <div className="space-y-4">
        <Sections sections={COOKIE_POLICY} />
        <StorageTable />
      </div>
    </div>
  );
}

function Row({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-4 p-5">
      <span className="text-pitch">{icon}</span>
      <div className="min-w-[12rem] flex-1">
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-ink/60">{text}</p>
      </div>
      {action}
    </div>
  );
}

/** Privacy settings: manage what's on this device, download your data, delete your account. */
export function PrivacySettingsPage() {
  const { user, signOut } = useAuth();
  const nav = useNavigate();
  const [cleared, setCleared] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [password, setPassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);

  const clear = () => {
    for (const k of PREFERENCE_KEYS) {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    }
    setCleared(true);
  };
  const download = async () => {
    setErr(null);
    setDownloading(true);
    try {
      const data = await authApi.exportData();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `upl-fantasy-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setDownloading(false);
    }
  };
  const remove = async () => {
    setDeleteErr(null);
    setDeleting(true);
    try {
      await authApi.deleteAccount(password);
      clear();
      await signOut();
      nav('/', { replace: true });
    } catch (e) {
      setDeleteErr(errorMessage(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Privacy settings" subtitle="Manage cookies and device storage, and your personal data." />
      <PolicyLinks current="settings" />
      <section className="card mb-5 divide-y divide-ink/5">
        <div className="p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold"><Cookie className="h-5 w-5 text-pitch" /> Cookies</h2>
          <p className="mt-1 text-sm text-ink/70">
            {BRAND.name} uses no cookies, no analytics and no advertising, so there is nothing to accept or reject. A few small items stay on this device to keep you signed in and remember your choices.{' '}
            <Link to={LEGAL.cookiesPath} className="font-semibold text-pitch">See the full list</Link>.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-pitch/10 px-3 py-1 font-semibold text-pitch">Essential: always on</span>
            <span className="rounded-full bg-ink/5 px-3 py-1 font-semibold text-ink/60">Analytics: not used</span>
            <span className="rounded-full bg-ink/5 px-3 py-1 font-semibold text-ink/60">Advertising: not used</span>
          </div>
        </div>
        <Row
          icon={<ShieldCheck className="h-5 w-5" />}
          title="Clear remembered choices"
          text="Forget the welcome screens and which news stories you've seen on this device. You stay signed in."
          action={<button className="btn-ghost" onClick={clear}>{cleared ? 'Cleared' : 'Clear'}</button>}
        />
      </section>

      <section className="card mb-5 divide-y divide-ink/5">
        <div className="p-5 pb-3">
          <h2 className="font-display text-lg font-bold">Your data</h2>
          <p className="mt-1 text-sm text-ink/70">Your rights under Uganda's Data Protection and Privacy Act, 2019.</p>
        </div>
        {user ? (
          <>
            <Row
              icon={<Download className="h-5 w-5" />}
              title="Download my data"
              text="Everything we hold about you (account, profile, fantasy team, leagues, votes, notifications) as one file."
              action={<button className="btn-ghost" onClick={download} disabled={downloading}>{downloading ? 'Preparing…' : 'Download'}</button>}
            />
            <Row icon={<FileText className="h-5 w-5" />} title="Correct my details" text="Change your name, favourite club and alerts." action={<Link to="/profile" className="btn-ghost">Edit profile</Link>} />
            <Row
              icon={<Trash2 className="h-5 w-5 text-clay" />}
              title="Delete my account"
              text="Permanently removes your account, fantasy team, league places and votes. This can't be undone."
              action={<button className="btn bg-clay text-white hover:bg-clay/90" onClick={() => setConfirm(true)}>Delete account</button>}
            />
            {err && <p className="px-5 py-3 text-sm text-clay">{err}</p>}
          </>
        ) : (
          <p className="p-5 text-sm text-ink/70">
            <Link to="/login" className="font-semibold text-pitch">Sign in</Link> to download your data or delete your account.
          </p>
        )}
      </section>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Delete your account?">
        <div className="space-y-3">
          <p className="text-sm text-ink/70">Your account, fantasy team, points history, league places and votes will be deleted for good. Leagues you created stay for their other members.</p>
          <input className="input" type="password" placeholder="Enter your password to confirm" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          {deleteErr && <p className="text-sm text-clay">{deleteErr}</p>}
          <div className="flex justify-end gap-2">
            <button className="btn-ghost" onClick={() => setConfirm(false)}>Cancel</button>
            <button className="btn bg-clay text-white hover:bg-clay/90" onClick={remove} disabled={!password || deleting}>{deleting ? 'Deleting…' : 'Delete for good'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
