import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DATA_KEY, DRAFT_KEY, amountInput, blankDraft, captureFromHash, currency, emptyData, hasDraft, id, localDate, mergeData, parseAmount, readDraft, validateData, type Data, type Draft, type Expense } from './domain';
import './styles.css';
import { PurposeInput } from './PurposeInput';
import { addCommonPeople, COMMON_PEOPLE_KEY } from './commonPeople';
import { CloudStorage } from './CloudStorage';

function load(): { data: Data; error: string } {
  try { const raw = localStorage.getItem(DATA_KEY); return { data: raw ? validateData(JSON.parse(raw)) : emptyData(), error: '' }; }
  catch { return { data: emptyData(), error: 'Saved data could not be read. Download the recovery file in Backup before resetting storage.' }; }
}
const initial = load();
function App() {
  const [data, setData] = useState<Data>(initial.data);
  const [blocked, setBlocked] = useState(!!initial.error);
  const [draft, setDraft] = useState<Draft>(readDraft);
  const draftRef = useRef(draft); draftRef.current = draft;
  const [tab, setTab] = useState('new');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState(initial.error);
  const [storageError, setStorageError] = useState('');
  const [pending, setPending] = useState<{ amount: string; message: string; time: string } | null>(null);
  const [query, setQuery] = useState('');
  const [personName, setPersonName] = useState('');
  const [personEdit, setPersonEdit] = useState<string | null>(null);
  const [guest, setGuest] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [importText, setImportText] = useState<Data | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [cloudStatus, setCloudStatus] = useState('Cloud not connected. Expenses are saved in this browser.');
  const patch = (p: Partial<Draft>) => setDraft(d => ({ ...d, ...p, touched: true }));
  useEffect(() => {
    if (blocked) return;
    try {
      if (localStorage.getItem(COMMON_PEOPLE_KEY)) return;
      const added = addCommonPeople(freshData());
      if (persist(added.data)) {
        localStorage.setItem(COMMON_PEOPLE_KEY, 'true');
        if (added.skipped) setNotice(`Added common contacts where space was available. ${added.skipped} names did not fit the 10-person limit; existing names were kept.`);
      }
    } catch { setError('Common contacts could not be stored. Your existing expenses were kept.'); }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); setStorageError(''); }
    catch { setStorageError('Draft could not be stored. Keep this page open and export your saved expenses.'); }
  }, [draft]);
  useEffect(() => {
    const handle = () => {
      if (!location.hash) return;
      const capture = { ...captureFromHash(location.hash), time: new Date().toISOString() };
      history.replaceState(null, '', location.pathname + location.search);
      if (hasDraft(draftRef.current)) setPending(capture);
      else { setDraft({ ...blankDraft(capture.time), amount: capture.amount }); setTab('new'); setNotice(capture.message); }
    };
    handle(); window.addEventListener('hashchange', handle);
    const sync = (e: StorageEvent) => { if (e.key === DATA_KEY) { const next = load(); setData(next.data); setBlocked(!!next.error); setError(next.error); } };
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('hashchange', handle); window.removeEventListener('storage', sync); };
  }, []);
  function persist(next: Data) {
    if (blocked) { setError('Storage needs recovery. Open Backup to download the recovery file.'); return false; }
    try {
      // Merge latest tab state before each mutation is handled by callers through freshData().
      localStorage.setItem(DATA_KEY, JSON.stringify(validateData(next))); setData(next); setError(''); return true;
    } catch (e) { setError(e instanceof Error ? `Could not save: ${e.message}` : 'Could not save to browser storage. Export a backup.'); return false; }
  }
  function freshData(): Data {
    const current = load();
    if (current.error) throw new Error(current.error);
    return current.data;
  }
  function mutate(fn: (d: Data) => Data): boolean {
    try { return persist(fn(freshData())); } catch (e) { setError((e as Error).message); return false; }
  }
  function save(e: React.FormEvent) {
    e.preventDefault();
    const amountPaise = parseAmount(draft.amount);
    if (!amountPaise) { setError('Enter a positive INR amount with up to two decimal places (maximum ₹99,99,99,999.99).'); return; }
    if (!draft.purpose.trim()) { setError('Tell us what this payment was for.'); return; }
    if (!draft.justMe && !draft.participants.length) { setError('Choose Just me or at least one person.'); return; }
    const time = new Date(draft.localDate);
    if (!Number.isFinite(time.getTime())) { setError('Choose a valid date and time.'); return; }
    const now = new Date().toISOString();
    const success = mutate(current => {
      const old = current.expenses.find(x => x.id === draft.editingId);
      if (draft.editingId && !old) throw new Error('This expense was removed in another tab. Start a new expense to save it again.');
      const expense: Expense = { id: old?.id ?? id(), amountPaise, purpose: draft.purpose.trim(), participants: draft.justMe ? [] : draft.participants, justMe: draft.justMe, occurredAt: time.toISOString(), createdAt: old?.createdAt ?? now, updatedAt: now };
      return { ...current, expenses: [expense, ...current.expenses.filter(x => x.id !== expense.id)] };
    });
    if (success) { setDraft(blankDraft()); setNotice(draft.editingId ? 'Expense updated.' : 'Expense saved. A little detail, remembered.'); setTab('history'); setQuery(''); setGuest(''); }
  }
  function togglePerson(p: { id: string; name: string }) {
    patch({ justMe: false, participants: draft.participants.some(x => x.id === p.id) ? draft.participants.filter(x => x.id !== p.id) : [...draft.participants, p] });
  }
  function savePerson(e: React.FormEvent) {
    e.preventDefault(); const name = personName.trim();
    if (!name) { setError('Enter a name.'); return; }
    const ok = mutate(current => {
      if (current.people.some(p => p.id !== personEdit && p.name.toLowerCase() === name.toLowerCase())) throw new Error('That name is already saved.');
      if (!personEdit && current.people.length >= 10) throw new Error('You can save up to 10 people. Use a one-time guest instead.');
      if (personEdit && !current.people.some(p => p.id === personEdit)) throw new Error('This person was removed in another tab.');
      return { ...current, people: personEdit ? current.people.map(p => p.id === personEdit ? { ...p, name } : p) : [...current.people, { id: id(), name }] };
    });
    if (ok) { setPersonName(''); setPersonEdit(null); setNotice('People updated. Names on previous expenses stay as recorded.'); }
  }
  function download(content: string, filename: string) {
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  async function readImport(file?: File) {
    if (!file) return;
    try { if (file.size > 10_000_000) throw new Error('Choose a backup smaller than 10 MB.'); setImportText(validateData(JSON.parse(await file.text()))); setError(''); }
    catch (e) { setError(e instanceof SyntaxError ? 'This file is not valid JSON. Nothing was imported.' : (e as Error).message); }
  }
  const historyItems = data.expenses.filter(e => `${e.purpose} ${e.justMe ? 'Just me' : e.participants.map(p => p.name).join(' ')}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.createdAt.localeCompare(a.createdAt));
  const monthTotal = data.expenses.filter(e => localDate(e.occurredAt).slice(0, 7) === localDate().slice(0, 7)).reduce((s, e) => s + e.amountPaise, 0);
  return <div className="app">
    <header><a className="brand" href={location.pathname} onClick={e => { e.preventDefault(); setTab('new'); }}><span className="brand-icon">p</span>pocket<span className="brand-caption">PERSONAL EXPENSES</span></a><span className="local-badge"><span/> On this device</span></header>
    <main>
      <div className="intro"><div><p className="eyebrow">SPEND. CAPTURE. REMEMBER.</p><h1>A little more<br className="desktop-break"/> mindful with money.</h1><p className="intro-copy">The payment is done. <br/>Keep the story that goes with it.</p></div><div className="month-card"><span>This month</span><strong>{currency(monthTotal)}</strong><small>{data.expenses.length} {data.expenses.length === 1 ? 'memory' : 'memories'} saved in your pocket</small><span className="card-art" aria-hidden="true">₹</span></div></div>
      <div className="workspace"><nav aria-label="Main"><button className={tab === 'new' ? 'active' : ''} onClick={() => setTab('new')}><span aria-hidden="true">＋</span>New expense</button><button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}><span aria-hidden="true">◷</span>History <small>{data.expenses.length}</small></button><button className={tab === 'people' ? 'active' : ''} onClick={() => setTab('people')}><span aria-hidden="true">♧</span>People</button><button className={tab === 'backup' ? 'active' : ''} onClick={() => setTab('backup')}><span aria-hidden="true">▣</span>Backup</button></nav>
      <section className="panel">
      <p className="cloud-summary">{cloudStatus} <button type="button" className="text-button" onClick={() => setTab('backup')}>Cloud settings</button></p>
      <div id="app-notice" role="status" aria-live="polite">{notice && <p className="notice">{notice}</p>}</div>
      {(error || storageError) && <div role="alert" className="error">{error || storageError}<button type="button" aria-label="Dismiss error" onClick={() => setError('')}>×</button></div>}
      <CloudStorage data={data} visible={tab === 'backup'} onStatus={setCloudStatus} onApply={(incoming, merge) => mutate(current => merge ? mergeData(current, incoming).data : incoming)}/>
      {tab === 'new' && <form onSubmit={save} noValidate>
        <div className="section-heading"><div><p className="eyebrow">{draft.editingId ? 'MAKE A CORRECTION' : 'THE EVERYDAY JOURNAL'}</p><h2>{draft.editingId ? 'Edit expense' : 'A payment to remember'}</h2></div><span className="step-badge">INR</span></div>
        <label htmlFor="amount">Amount paid</label><div className="amount-field"><span aria-hidden="true">₹</span><input id="amount" inputMode="decimal" autoComplete="off" placeholder="0.00" value={draft.amount} onChange={e => patch({ amount: e.target.value })} aria-describedby="amount-help"/></div><p id="amount-help" className="hint">Captured or typed, always yours to check.</p>
        <PurposeInput value={draft.purpose} onChange={purpose => patch({ purpose })} suspended={!!pending}/>
        <fieldset><legend>Who was with you?</legend><p className="hint">Choose everyone who was there. No splitting, just remembering.</p><div className="chips"><button type="button" aria-pressed={draft.justMe} className={'chip ' + (draft.justMe ? 'selected' : '')} onClick={() => patch({ justMe: !draft.justMe, participants: [] })}>Just me {draft.justMe && '✓'}</button>{data.people.map(p => <button type="button" key={p.id} aria-pressed={draft.participants.some(x => x.id === p.id)} className={'chip ' + (draft.participants.some(x => x.id === p.id) ? 'selected' : '')} onClick={() => togglePerson(p)}>{draft.participants.find(x => x.id === p.id)?.name ?? p.name} {draft.participants.some(x => x.id === p.id) && '✓'}</button>)}{draft.participants.filter(p => !p.id || !data.people.some(x => x.id === p.id)).map((p, i) => <button type="button" className="chip selected" aria-pressed="true" key={`${p.id}-${i}`} onClick={() => patch({ participants: draft.participants.filter(x => x !== p) })}>{p.name} ×</button>)}</div>
        {!data.people.length && <p className="hint">Save your regular people in <button type="button" className="text-button" onClick={() => setTab('people')}>People</button>, or add a guest below.</p>}
        <div className="guest-row"><input aria-label="One-time guest name" placeholder="One-time guest name" maxLength={40} value={guest} onChange={e => setGuest(e.target.value)}/><button type="button" className="secondary" onClick={() => { const name = guest.trim(); if (!name) { setError('Enter a guest name first.'); return; } if (draft.participants.length >= 50) { setError('Maximum 50 participants per expense.'); return; } if (draft.participants.some(p => p.name.toLowerCase() === name.toLowerCase())) { setError('This person is already selected.'); return; } patch({ justMe: false, participants: [...draft.participants, { name }] }); setGuest(''); }}>Add guest</button></div></fieldset>
        <div className="date-row"><label htmlFor="date">Date & time</label><input type="datetime-local" id="date" value={draft.localDate} onChange={e => patch({ localDate: e.target.value })}/></div>
        <div className="save-bar"><button type="submit" className="primary">{draft.editingId ? 'Save changes' : 'Save expense'}<span aria-hidden="true">✓</span></button>{hasDraft(draft) && <button type="button" className="text-button" onClick={() => setConfirmReset(true)}>{draft.editingId ? 'Cancel editing' : 'Clear draft'}</button>}<p className="hint">Private by default. Saved only in this browser.</p></div>
      </form>}
      {tab === 'history' && <><div className="section-heading"><div><p className="eyebrow">YOUR EVERYDAY, REMEMBERED</p><h2>Expense history</h2></div></div><input className="search" aria-label="Search history" placeholder="Search a purpose or person" value={query} onChange={e => setQuery(e.target.value)}/><p className="hint">{historyItems.length} {historyItems.length === 1 ? 'expense' : 'expenses'} · newest first</p><div className="expense-list">{historyItems.map(e => <article className="expense" key={e.id}><div className="expense-top"><h3>{e.purpose}</h3><strong>{currency(e.amountPaise)}</strong></div><p>{e.justMe ? 'Just me' : e.participants.map(p => p.name).join(', ')}</p><time dateTime={e.occurredAt}>{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(e.occurredAt))}</time><div className="row-actions"><button className="text-button" onClick={() => { if (hasDraft(draft)) { setError('Clear or save your current draft before editing an expense.'); return; } setDraft({ amount: amountInput(e.amountPaise), purpose: e.purpose, participants: e.participants, justMe: e.justMe, localDate: localDate(e.occurredAt), editingId: e.id }); setTab('new'); setNotice('Editing a saved expense.'); }}>Edit<span className="sr-only"> {e.purpose}</span></button><button className="text-button danger" onClick={() => setConfirmDelete(e.id)}>Delete<span className="sr-only"> {e.purpose}</span></button></div></article>)}</div>{!historyItems.length && <div className="empty"><span aria-hidden="true">◷</span><h3>{query ? 'No matching memories' : 'Your story starts here'}</h3><p>{query ? 'Try another purpose or name.' : 'Save your first expense and find it here.'}</p><button className="secondary" onClick={() => setTab('new')}>Add an expense</button></div>}</>}
      {tab === 'people' && <><div className="section-heading"><div><p className="eyebrow">THE PEOPLE IN YOUR EVERYDAY</p><h2>Your regulars</h2></div><span className="step-badge">{data.people.length}/10</span></div><p className="subcopy">Keep up to 10 names close at hand. Guests can always join an individual expense.</p><form className="people-form" onSubmit={savePerson}><label htmlFor="person-name">{personEdit ? 'Edit saved name' : 'Add a saved name'}</label><div className="guest-row"><input id="person-name" maxLength={40} placeholder="Their name" value={personName} onChange={e => setPersonName(e.target.value)}/><button className="primary compact" disabled={!personEdit && data.people.length >= 10}>{personEdit ? 'Update' : 'Add person'}</button></div>{personEdit && <button type="button" className="text-button" onClick={() => { setPersonEdit(null); setPersonName(''); }}>Cancel</button>}</form><ul className="people-list">{data.people.map(p => <li key={p.id}><span className="avatar">{p.name[0].toUpperCase()}</span><strong>{p.name}</strong><button className="text-button" aria-label={`Edit ${p.name}`} onClick={() => { setPersonEdit(p.id); setPersonName(p.name); }}>Edit</button><button className="text-button danger" aria-label={`Remove ${p.name}`} onClick={() => { if (mutate(d => ({ ...d, people: d.people.filter(x => x.id !== p.id) }))) { setNotice('Person removed. Past expenses keep their recorded name.'); if (personEdit === p.id) { setPersonEdit(null); setPersonName(''); } } }}>Remove</button></li>)}</ul><p className="hint">No Contacts access. Editing or removing a saved name never rewrites your history.</p></>}
      {tab === 'backup' && <><div className="section-heading"><div><p className="eyebrow">A COPY FOR SAFEKEEPING</p><h2>Your data, with you</h2></div></div><p className="subcopy">Your expenses live in this browser. Export a backup regularly, before clearing browser data or changing devices.</p><div className="backup-card"><h3>Export a backup</h3><p>Download all saved expenses and people as JSON. Your unsaved draft is not included.</p><button className="primary compact" disabled={blocked} onClick={() => { try { download(JSON.stringify(freshData(), null, 2), `pocket-backup-${new Date().toISOString().slice(0, 10)}.json`); } catch (e) { setError((e as Error).message); } }}>Download JSON</button></div><div className="backup-card"><h3>Restore or move your data</h3><p>Import a Pocket JSON backup. New records are merged. Matching IDs keep the existing version, so the same backup can be imported twice safely.</p><label className="file-label" htmlFor="import">Choose JSON backup</label><input id="import" className="file-input" type="file" accept=".json,application/json" onChange={e => { void readImport(e.target.files?.[0]); e.target.value = ''; }}/><p className="hint">Up to 10 saved people. Extra imported names remain on their expenses. Cloud sync is available when connected above.</p></div>{blocked && <div className="backup-card"><h3>Recover unreadable storage</h3><button className="secondary" onClick={() => { try { download(localStorage.getItem(DATA_KEY) || 'null', 'pocket-recovery.json'); } catch { setError('Browser storage is inaccessible. Check browser settings.'); } }}>Download recovery file</button><p>After downloading the recovery file, reset the unreadable data to enable saving. This removes the stored expense data.</p><button className="text-button danger" onClick={() => setConfirmReset(true)}>Reset unreadable data</button></div>}<p className="hint">Use the same browser the Shortcut opens. A Home Screen app may have separate storage; use JSON to move data between them.</p></>}
      </section><aside><span className="aside-symbol" aria-hidden="true">✳</span><h3>More than a number.</h3><p>A meal with friends.<br/>A small treat for yourself.<br/>A good day, remembered.</p><hr/><p className="aside-small">Back Tap brings the amount.<br/>You add the rest.</p><span className="privacy-note">Your data. Your choice.<br/>Just your pocket.</span></aside></div>
    </main><footer>Made for the everyday.<span>INR · Stored in your browser</span></footer>
    {pending && <Dialog title="A new payment arrived" onCancel={() => setPending(null)}><p>Your current draft is safe. Replace it with {pending.amount ? currency(parseAmount(pending.amount)!) : 'a blank amount for manual entry'}?</p><p className="hint">The date will use this new launch time.</p><button className="primary" onClick={() => { setDraft({ ...blankDraft(pending.time), amount: pending.amount }); setNotice(pending.message); setPending(null); setTab('new'); setGuest(''); }}>Replace draft</button><button className="secondary" onClick={() => setPending(null)}>Keep current draft</button></Dialog>}
    {confirmDelete && <Dialog title="Delete this expense?" onCancel={() => setConfirmDelete(null)}><p>This removes the expense from this browser.</p><button className="primary danger-bg" onClick={() => { if (mutate(d => ({ ...d, expenses: d.expenses.filter(e => e.id !== confirmDelete) }))) { setNotice('Expense deleted.'); setConfirmDelete(null); } }}>Delete expense</button><button className="secondary" onClick={() => setConfirmDelete(null)}>Keep expense</button></Dialog>}
    {confirmReset && <Dialog title={blocked && tab === 'backup' ? 'Reset unreadable storage?' : 'Discard this draft?'} onCancel={() => setConfirmReset(false)}><p>{blocked && tab === 'backup' ? 'Download your recovery file first. Resetting removes the unreadable saved data.' : 'Your unsaved changes will be removed.'}</p><button className="primary danger-bg" onClick={() => { if (blocked && tab === 'backup') { try { localStorage.removeItem(DATA_KEY); setData(emptyData()); setBlocked(false); setError(''); } catch { setError('Could not reset browser storage.'); } } else { setDraft(blankDraft()); setGuest(''); } setConfirmReset(false); }}>Discard {blocked && tab === 'backup' ? 'stored data' : 'draft'}</button><button className="secondary" onClick={() => setConfirmReset(false)}>Cancel</button></Dialog>}
    {importText && <Dialog title="Import this backup?" onCancel={() => setImportText(null)}><p>{importText.expenses.length} expenses and {importText.people.length} saved people found. Existing records are kept when IDs match.</p><button className="primary" onClick={() => { let result: ReturnType<typeof mergeData> | undefined; if (mutate(d => { result = mergeData(d, importText); return result.data; }) && result) { setNotice(`Imported ${result.added} expenses. Skipped ${result.skipped} existing records${result.skippedPeople ? `; ${result.skippedPeople} saved names did not fit` : ''}.`); setImportText(null); } }}>Merge backup</button><button className="secondary" onClick={() => setImportText(null)}>Cancel</button></Dialog>}
  </div>;
}
function Dialog({ title, children, onCancel }: { title: string; children: React.ReactNode; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const el = ref.current!; el.showModal(); return () => el.close(); }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); onCancel(); }}><h2 id="dialog-title">{title}</h2>{children}</dialog>;
}
createRoot(document.getElementById('root')!).render(<App/>);
