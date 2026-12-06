import { useEffect, useRef, useState } from 'react';
type Result = { isFinal: boolean; 0: { transcript: string } };
type Recognition = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((event: { results: ArrayLike<Result> }) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void; abort: () => void };
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
export const COMMON_PURPOSES = ['Food', 'Travel', 'Shopping', 'Others'];
export function PurposeInput({ value, onChange, suspended }: { value: string; onChange: (text: string) => void; suspended: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const recognition = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState('');
  function abort() { const current = recognition.current; recognition.current = null; if (current) { current.onresult = null; current.onend = null; current.onerror = null; current.abort(); } setListening(false); }
  useEffect(() => () => { const current = recognition.current; if (current) { current.onresult = null; current.onend = null; current.onerror = null; current.abort(); } }, []);
  useEffect(() => { if (suspended) abort(); }, [suspended]);
  function speak() {
    if (listening) { recognition.current?.stop(); return; }
    const w = window as SpeechWindow;
    const Constructor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Constructor) { input.current?.focus(); setMessage('Tap the microphone on your iPhone keyboard to dictate. If it is missing, enable Settings → General → Keyboard → Enable Dictation.'); return; }
    try {
      const instance = new Constructor(); recognition.current = instance;
      let heard = false; let failed = false;
      instance.lang = 'en-IN'; instance.continuous = false; instance.interimResults = true;
      instance.onresult = event => { if (recognition.current !== instance) return; const transcript = Array.from(event.results).map(r => r[0].transcript).join(' ').trim(); if (transcript) { heard = true; onChange(transcript.slice(0, 160)); } };
      instance.onerror = event => { if (recognition.current !== instance) return; failed = true; const denied = ['not-allowed', 'service-not-allowed', 'audio-capture'].includes(event.error); setMessage(denied ? 'Microphone unavailable or permission denied. Tap the description, then use your keyboard microphone, or type.' : 'Voice recognition could not finish. Try again, use keyboard dictation, or type.'); setListening(false); };
      instance.onend = () => { if (recognition.current === instance) { recognition.current = null; setListening(false); if (!failed) setMessage(heard ? 'Voice captured. Review the description (up to 160 characters) before saving.' : 'No speech detected. Try again or use your keyboard microphone.'); } };
      setMessage('Listening… Speak your description, then review the text.'); setListening(true); instance.start();
    } catch { recognition.current = null; setListening(false); setMessage('Voice recognition is unavailable here. Tap the description and use your keyboard microphone.'); input.current?.focus(); }
  }
  return <div className="field"><label htmlFor="purpose">What was this payment for? <span className="required">Required</span></label>
    <div className="chips purpose-chips" role="group" aria-label="Common expenses">{COMMON_PURPOSES.map(name => <button key={name} type="button" className={'chip ' + (value === name ? 'selected' : '')} aria-pressed={value === name} onClick={() => { abort(); onChange(name); }}>{name}</button>)}</div>
    <input ref={input} id="purpose" placeholder="Choose above, speak, or type a description" maxLength={160} value={value} onChange={e => onChange(e.target.value)} aria-describedby="voice-help"/>
    <button type="button" className={'secondary voice-button ' + (listening ? 'listening' : '')} onClick={speak} disabled={suspended} aria-pressed={listening}>{listening ? 'Stop listening' : 'Speak description'}</button>
    <p id="voice-help" className="hint" role="status">{message || 'Voice replaces the description. Your browser’s speech service may process audio online. iPhone keyboard dictation also works.'}</p>
  </div>;
}
