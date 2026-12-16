import { useState } from 'react';
import type { Channel, Delivery, MessageKind } from '../../shared/types';

export const KIND_LABEL: Record<MessageKind, string> = {
  received: 'Request received', confirmed: 'Confirmed', declined: 'Declined', cancelled: 'Cancelled', reminder: 'Reminder', custom: 'Message from the studio',
};

export const DELIVERY_LABEL: Record<Delivery, string> = {
  sent: 'Sent', demo: 'Demo inbox only', limited: 'Daily email limit reached', failed: 'Email failed',
};

export const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** A text message drawn as a phone chat bubble. */
export function SmsBubble({ text, to, at }: { text: string; to: string; at: string }) {
  return (
    <div className="sms">
      <div className="sms-head"><span>Text to {to}</span><span>{when(at)}</span></div>
      <p className="bubble">{text}</p>
    </div>
  );
}

/**
 * An email preview. The HTML is shown in a sandboxed iframe with scripts off,
 * so the email's own markup can't affect or run inside this page.
 */
export function EmailPreview({ subject, to, at, html, loadHtml }: {
  subject: string | null; to: string; at: string; html?: string | null; loadHtml?: () => Promise<string | null>;
}) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState<string | null>(html ?? null);
  async function toggle() {
    if (!open && body == null && loadHtml) setBody(await loadHtml());
    setOpen((o) => !o);
  }
  return (
    <div className="mail">
      <button type="button" className="mail-head" onClick={toggle} aria-expanded={open}>
        <span className="mail-icon" aria-hidden="true">✉</span>
        <span className="grow"><b>{subject}</b><span className="muted small block">To {to} · {when(at)}</span></span>
        <span className="muted small">{open ? 'Hide' : 'Open'}</span>
      </button>
      {open && body && <iframe className="mail-frame" title={subject ?? 'Email'} sandbox="" srcDoc={body} />}
    </div>
  );
}

export function ChannelIcon({ channel }: { channel: Channel }) {
  return <span className={`ch ch-${channel}`} title={channel === 'email' ? 'Email' : 'Text message'}>{channel === 'email' ? '✉' : '💬'}</span>;
}
