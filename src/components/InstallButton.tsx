import { useEffect, useState } from 'react';

// Chrome/Edge/Android fire `beforeinstallprompt` when the site can be installed.
// We keep the event and show our own "Install app" button. iPhones don't fire it,
// so there we show a short tip instead (Share → Add to Home Screen).
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export default function InstallButton() {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [tip, setTip] = useState(false);

  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); setPrompt(e as PromptEvent); };
    const done = () => setPrompt(null);
    window.addEventListener('beforeinstallprompt', keep);
    window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('beforeinstallprompt', keep); window.removeEventListener('appinstalled', done); };
  }, []);

  if (installed()) return null;
  if (prompt) {
    return <button className="btn small ghost light install" onClick={async () => { await prompt.prompt(); await prompt.userChoice; setPrompt(null); }}>Install app</button>;
  }
  if (!isIOS()) return null;
  return (
    <span className="install-wrap">
      <button className="btn small ghost light install" onClick={() => setTip((t) => !t)} aria-expanded={tip}>Install app</button>
      {tip && <span className="install-tip" role="note">Tap <b>Share</b>, then <b>Add to Home Screen</b>.</span>}
    </span>
  );
}
