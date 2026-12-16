import { useEffect, useState } from 'react';
import type { OutboxMessage } from '../../../shared/types';
import { ChannelIcon, DELIVERY_LABEL, EmailPreview, KIND_LABEL, SmsBubble } from '../../components/MessageView';
import { adminApi } from '../../lib/api';

// Every email and text the studio has sent, newest first.
export default function Outbox({ version }: { version: number }) {
  const [list, setList] = useState<OutboxMessage[] | null>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => { adminApi.outbox().then(setList).catch((e) => setError(e.message)); }, [version]);

  if (!list) return <p className="muted">{error || 'Loading…'}</p>;
  if (!list.length) return <div className="empty"><h3>No messages yet</h3><p className="muted">Emails and texts to customers will be listed here.</p></div>;

  return (
    <>
      <p className="small muted">Texts are not really sent in this demo; customers see them on their booking page. Emails are sent for real once an email key is set up.</p>
      <ul className="outbox">
        {list.map((m) => (
          <li key={m.id}>
            <button className="out-row" onClick={() => setOpen(open === m.id ? null : m.id)} aria-expanded={open === m.id}>
              <ChannelIcon channel={m.channel} />
              <span className="grow">
                <b>{m.customerName}</b> <span className="muted small">· {m.ref} · {KIND_LABEL[m.kind]}</span>
                <span className="block small muted clip">{m.subject ?? m.text}</span>
              </span>
              <span className={`dl dl-${m.delivery}`}>{DELIVERY_LABEL[m.delivery]}</span>
              <span className="muted small nowrap">{new Date(m.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
            </button>
            {open === m.id && (
              <div className="out-body">
                {m.channel === 'sms'
                  ? <SmsBubble text={m.text} to={m.to} at={m.createdAt} />
                  : <EmailPreview subject={m.subject} to={m.to} at={m.createdAt} loadHtml={() => adminApi.messageBody(m.id).then((r) => r.html)} />}
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
