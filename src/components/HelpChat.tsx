import { Fragment, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { FAQ, matchFaq } from '../../shared/faq';
import { fmtTime } from '../../shared/time';
import { api } from '../lib/api';

type Msg = { role: 'user' | 'assistant'; text: string; source?: 'faq' | 'ai' | 'error'; question?: string };

const SUGGESTED = ['how-booking-works', 'prices', 'payment', 'cancel', 'prep', 'location'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const GREETING: Msg = { role: 'assistant', text: "Hi! I can answer questions about our styles, prices, booking and policies. Pick a question or type your own." };

/**
 * Shows answer text safely: plain text, line breaks, and only links to this site's own pages.
 * (No HTML from the answer is ever rendered.)
 */
function Rich({ text, onNavigate }: { text: string; onNavigate: () => void }) {
  return (
    <>
      {text.split('\n').map((line, i) => {
        const parts: ReactNode[] = [];
        let last = 0;
        for (const m of line.matchAll(/\[([^\]]+)\]\((\/[a-z]*)\)/g)) {
          parts.push(line.slice(last, m.index));
          parts.push(<Link key={m.index} to={m[2]} onClick={onNavigate}>{m[1]}</Link>);
          last = m.index! + m[0].length;
        }
        parts.push(line.slice(last));
        return <Fragment key={i}>{i > 0 && <br />}{parts}</Fragment>;
      })}
    </>
  );
}

export default function HelpChat() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: 'smooth' }); }, [msgs, busy]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (pathname.startsWith('/admin')) return null;

  const add = (m: Msg) => setMsgs((list) => [...list, m]);

  async function askAi(question: string) {
    setBusy(true);
    // Recent conversation (without the greeting or error notes) gives the AI context for follow-ups.
    const history = msgs.filter((m) => m !== GREETING && m.source !== 'error').slice(-6).map((m) => ({ role: m.role, content: m.text }));
    try {
      const { answer } = await api.help(question, history);
      add({ role: 'assistant', text: answer, source: 'ai' });
    } catch (e) {
      add({ role: 'assistant', text: (e as Error).message, source: 'error' });
    }
    setBusy(false);
  }

  async function ask(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setInput('');
    add({ role: 'user', text: q });
    const faq = matchFaq(q);
    if (!faq) return askAi(q);
    let text = faq.a;
    if (text.includes('{{hours}}')) {
      const hours = await api.hours().catch(() => null);
      text = text.replace('{{hours}}', hours
        ? [1, 2, 3, 4, 5, 6, 0].map((d) => `${DAYS[d]}: ${hours[d] ? `${fmtTime(hours[d].openMin)} to ${fmtTime(hours[d].closeMin)}` : 'closed'}`).join('\n')
        : 'shown at the bottom of every page.');
    }
    add({ role: 'assistant', text, source: 'faq', question: q });
  }

  const submit = (e: FormEvent) => { e.preventDefault(); ask(input); };
  const close = () => setOpen(false);

  return (
    <>
      <button className={`help-fab ${open ? 'hide' : ''}`} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open}>
        <span aria-hidden="true">?</span> Help
      </button>
      {open && (
        <section className="help" role="dialog" aria-label="Help assistant">
          <header>
            <div><b>Ask Book the Look</b><span>Instant answers, plus AI for anything else</span></div>
            <button className="x" onClick={close} aria-label="Close help">×</button>
          </header>
          <div className="help-log" ref={logRef} aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={`hm ${m.role} ${m.source ?? ''}`}>
                <p><Rich text={m.text} onNavigate={close} /></p>
                {m.source === 'faq' && (
                  <span className="hm-meta">Quick answer · <button className="link" onClick={() => m.question && askAi(m.question)} disabled={busy}>Not what you meant? Ask the AI</button></span>
                )}
                {m.source === 'ai' && <span className="hm-meta">AI answer · can make mistakes, so check the Services page for exact details</span>}
              </div>
            ))}
            {msgs.length === 1 && (
              <div className="help-chips">
                {SUGGESTED.map((id) => { const f = FAQ.find((x) => x.id === id)!; return <button key={id} className="hchip" onClick={() => ask(f.q)}>{f.q}</button>; })}
              </div>
            )}
            {busy && <div className="hm assistant"><p className="typing" aria-label="Thinking"><span /><span /><span /></p></div>}
          </div>
          <form className="help-form" onSubmit={submit}>
            <label className="sr" htmlFor="help-q">Your question</label>
            <input id="help-q" ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} maxLength={300} placeholder="e.g. How long do knotless braids last?" autoComplete="off" />
            <button className="btn small gold" disabled={busy || !input.trim()}>Send</button>
          </form>
        </section>
      )}
    </>
  );
}
