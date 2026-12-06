import { useEffect, useRef, useState } from 'react';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { validateData, type Data } from './domain';
export const CLOUD_CONFIG_KEY = 'pocket.cloud.config.v1';
type Config = { url: string; key: string };
function readConfig(): Config | null {
  try { const v = JSON.parse(localStorage.getItem(CLOUD_CONFIG_KEY) || 'null'); return v && typeof v.url === 'string' && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(v.url) && typeof v.key === 'string' && v.key.startsWith('sb_publishable_') ? v : null; } catch { return null; }
}
export function CloudStorage({ data, visible, onApply, onStatus }: { data: Data; visible: boolean; onApply: (data: Data, merge: boolean) => boolean; onStatus: (status: string) => void }) {
  const [config, setConfig] = useState<Config | null>(readConfig);
  const [url, setUrl] = useState(config?.url || '');
  const [key, setKey] = useState(config?.key || '');
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [user, setUser] = useState<string | null>(null);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [status, setStatus] = useState('Cloud not connected. Expenses are saved in this browser.');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const [remote, setRemote] = useState<Data | null>(null);
  const [ready, setReady] = useState(false); const [tick, setTick] = useState(0);
  const latest = useRef(data); latest.current = data;
  const revision = useRef<number | null>(null);
  const lastSaved = useRef(''); const generation = useRef(0); const writing = useRef(false);
  const report = (message: string) => { setStatus(message); onStatus(message); };
  useEffect(() => {
    if (!config) return;
    const c = createClient(config.url, config.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: `pocket.auth.${new URL(config.url).hostname}` } });
    setClient(c);
    const { data: subscription } = c.auth.onAuthStateChange((_event, session) => setUser(session?.user.id ?? null));
    return () => { subscription.subscription.unsubscribe(); c.auth.stopAutoRefresh(); generation.current++; };
  }, [config]);
  async function checkCloud(c = client, uid = user) {
    if (!c || !uid) return;
    const token = ++generation.current; setReady(false); setRemote(null); setBusy(true); setError(''); report('Checking private cloud database…');
    try {
      const owner = await c.from('pocket_owner').select('user_id').eq('user_id', uid).maybeSingle();
      if (owner.error) throw owner.error;
      if (!owner.data) throw new Error('This account is not the configured Pocket owner. Complete the owner setup SQL.');
      const result = await c.from('pocket_data').select('data,revision').eq('owner_id', uid).maybeSingle();
      if (result.error) throw result.error;
      if (generation.current !== token) return;
      revision.current = result.data?.revision ?? null;
      if (result.data) {
        const checked = validateData(result.data.data);
        lastSaved.current = JSON.stringify(checked);
        if (lastSaved.current === JSON.stringify(latest.current)) { setReady(true); report('Cloud is up to date.'); }
        else { setRemote(checked); report('Cloud data found. Choose how to load it in Backup. Automatic upload is paused.'); }
      } else { lastSaved.current = ''; setReady(true); report('Private database connected. Preparing first upload…'); }
    } catch (e) { if (generation.current === token) { setError((e as Error).message); report('Cloud unavailable. Browser copy is safe; upload is paused.'); } }
    finally { if (generation.current === token) setBusy(false); }
  }
  useEffect(() => {
    if (client && user) void checkCloud(client, user);
    else { generation.current++; setReady(false); setRemote(null); revision.current = null; lastSaved.current = ''; report(config ? 'Sign in through Backup to connect your private database.' : 'Cloud not connected. Expenses are saved in this browser.'); }
  }, [client, user]);
  useEffect(() => {
    if (!client || !user || !ready) return;
    const json = JSON.stringify(data);
    if (json === lastSaved.current) return;
    report('Saved in this browser. Cloud upload pending…');
    const timer = setTimeout(async () => {
      if (writing.current) return;
      writing.current = true; setBusy(true); const token = generation.current;
      try {
        const snapshot = validateData(JSON.parse(json));
        const nextRevision = (revision.current ?? 0) + 1;
        const result = revision.current === null
          ? await client.from('pocket_data').insert({ owner_id: user, data: snapshot, revision: nextRevision }).select('revision').single()
          : await client.from('pocket_data').update({ data: snapshot, revision: nextRevision }).eq('owner_id', user).eq('revision', revision.current).select('revision').maybeSingle();
        if (result.error) throw result.error;
        if (!result.data) throw new Error('Cloud changed on another device. Click Check cloud, then load or merge its data.');
        if (generation.current !== token) return;
        revision.current = result.data.revision; lastSaved.current = json;
        report(json === JSON.stringify(latest.current) ? 'Saved in this browser and private cloud.' : 'Saved in this browser. Cloud upload pending…');
      } catch (e) { if (generation.current === token) { setReady(false); setError((e as Error).message); report('Saved in this browser. Cloud upload failed; click Check cloud to retry.'); } }
      finally { writing.current = false; if (generation.current === token) { setBusy(false); setTick(t => t + 1); } }
    }, 600);
    return () => clearTimeout(timer);
  }, [data, client, user, ready, tick]);
  useEffect(() => {
    const online = () => { if (!writing.current) void checkCloud(); };
    window.addEventListener('online', online); return () => window.removeEventListener('online', online);
  }, [client, user]);
  function configure(e: React.FormEvent) {
    e.preventDefault();
    const cleanUrl = url.trim().replace(/\/$/, ''); const cleanKey = key.trim();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cleanUrl) || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(cleanKey)) { setError('Use your https://PROJECT.supabase.co URL and sb_publishable_ key. Secret/service-role keys must never be used here.'); return; }
    try { const next = { url: cleanUrl, key: cleanKey }; localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(next)); setConfig(next); setError(''); } catch { setError('Could not store connection settings in this browser.'); }
  }
  async function signIn(e: React.FormEvent) {
    e.preventDefault(); if (!client) return; setBusy(true); setError('');
    try { const result = await client.auth.signInWithPassword({ email: email.trim(), password }); if (result.error) throw result.error; setPassword(''); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  async function signOut() {
    if (!client || writing.current) return;
    setBusy(true); try { const result = await client.auth.signOut({ scope: 'local' }); if (result.error) throw result.error; setUser(null); setPassword(''); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <section hidden={!visible} className="cloud-section" aria-label="Private cloud storage"><div className="section-heading"><div><p className="eyebrow">YOUR PRIVATE DATABASE</p><h2>Cloud storage</h2></div></div>
    <p className="subcopy">Connect your own Supabase project and owner account. Browser saves keep working offline; cloud changes upload while you are signed in and this page is open.</p>
    <p className="notice" role="status">{status}</p>{error && <p role="alert" className="error">{error}</p>}
    {!config && <form onSubmit={configure} className="cloud-form"><label htmlFor="cloud-url">Supabase project URL</label><input id="cloud-url" type="url" required placeholder="https://your-project.supabase.co" value={url} onChange={e => setUrl(e.target.value)}/><label htmlFor="cloud-key">Publishable API key</label><input id="cloud-key" required autoComplete="off" placeholder="sb_publishable_…" value={key} onChange={e => setKey(e.target.value)}/><p className="hint">Use only the public publishable key. Follow CLOUD_SETUP.md to create the database and restrict it to your account.</p><button className="primary">Connect database</button></form>}
    {config && !user && <form onSubmit={signIn} className="cloud-form"><label htmlFor="cloud-email">Owner email</label><input id="cloud-email" type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)}/><label htmlFor="cloud-password">Password</label><input id="cloud-password" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}/><button disabled={busy} className="primary">Sign in</button><p className="hint">Create your owner user in Supabase first. Public sign-up is not offered.</p></form>}
    {user && <div className="cloud-actions"><button type="button" className="secondary" disabled={busy} onClick={() => void checkCloud()}>Check cloud</button><button type="button" className="text-button" disabled={busy} onClick={() => void signOut()}>Sign out</button></div>}
    {remote && <div className="backup-card"><h3>Cloud data is ready to load</h3><p>{remote.expenses.length} expenses and {remote.people.length} saved names. Uploads stay paused until you choose.</p><button className="primary" disabled={busy} onClick={() => { if (onApply(remote, true)) { setRemote(null); setReady(true); setError(''); report('Cloud data merged. Preparing upload…'); } }}>Merge with this browser</button><button className="secondary" disabled={busy} onClick={() => { if (window.confirm('Replace this browser’s saved expenses and people with the cloud copy? Export a JSON backup first if you need the browser copy.') && onApply(remote, false)) { setRemote(null); setReady(true); setError(''); report('Loaded cloud data into this browser.'); } }}>Replace browser with cloud</button><p className="hint">Merge keeps this browser’s version for matching IDs. A merge can bring back expenses deleted on another device. To mirror cloud deletions, replace with the cloud copy.</p></div>}
    {config && !user && <button type="button" className="text-button" disabled={busy} onClick={() => { try { localStorage.removeItem(CLOUD_CONFIG_KEY); setConfig(null); setClient(null); setError(''); } catch { setError('Could not remove connection settings.'); } }}>Change database connection</button>}
    <p className="hint">Sign-out disconnects cloud access; saved browser expenses remain on this device. Use Check cloud before editing on a second device. Export JSON regularly as an independent backup.</p><hr/>
  </section>;
}
