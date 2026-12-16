import { useEffect, useState } from 'react';

type Health = { ok: boolean; time: string };

// Phase 0 placeholder page: proves the React app and the API are both deployed.
export default function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setHealth)
      .catch(() => setError(true));
  }, []);

  return (
    <main className="hero">
      <img src="/logo.svg" alt="" width={88} height={88} />
      <h1>Book the Look</h1>
      <p>Braids, cornrows and natural hair, booked in a minute. Online booking is coming soon.</p>
      <p className={`status ${health ? 'ok' : error ? 'bad' : ''}`}>
        {health ? 'API connected' : error ? 'API not reachable' : 'Checking API…'}
      </p>
    </main>
  );
}
