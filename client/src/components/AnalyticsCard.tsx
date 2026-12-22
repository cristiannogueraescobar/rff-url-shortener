import { useState } from 'react';
import { request, shortUrl, type SavedLink, type Stats } from '../lib/links';

export function AnalyticsCard({ link, onForget }: {
  link: SavedLink;
  onForget: () => void;
}) {
  const [stats, setStats] = useState<Stats>();
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const expired = link.expiresAt && Date.parse(link.expiresAt) <= Date.now();
  const url = shortUrl(link.slug);

  async function refresh() {
    setLoading(true);
    setError('');
    try {
      const data = await request<Stats>(`/api/links/${encodeURIComponent(link.slug)}/stats`, {
        headers: { Authorization: `Bearer ${link.managementToken}` },
      });
      setStats(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load analytics.');
    } finally {
      setLoading(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus('Copied to clipboard.');
    } catch {
      setStatus('Please copy the link manually.');
    }
  }

  const max = Math.max(1, ...(stats?.daily.map(day => day.clicks) || []));

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <a href={url} target="_blank" rel="noopener noreferrer" className="break-all font-bold text-indigo-700 hover:underline">{url}</a>
          <p title={link.destinationUrl} className="mt-1 truncate text-sm text-slate-600">{link.destinationUrl}</p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${expired ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>
          {expired ? 'Expired' : 'Active'}
        </span>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {link.expiresAt ? `Expires ${new Date(link.expiresAt).toLocaleString()}` : 'No expiration'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={copy} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">Copy link</button>
        <button onClick={refresh} disabled={loading} className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-800 disabled:opacity-60">
          {loading ? 'Loading…' : stats ? 'Refresh stats' : 'View analytics'}
        </button>
        <button onClick={onForget} className="ml-auto px-2 py-2 text-xs text-slate-500 hover:text-red-700" title="Remove from this browser only">Forget</button>
      </div>
      {status && <p role="status" className="mt-2 text-xs text-slate-600">{status}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-red-700">{error}</p>}
      {stats && (
        <section className="mt-4 rounded-xl bg-slate-50 p-4" aria-label="Click analytics">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">Total redirects</p>
          <p className="mt-1 text-3xl font-bold">{stats.total}</p>
          <p className="mt-3 text-xs font-medium text-slate-600">Last 7 days (UTC)</p>
          <div className="mt-1 grid grid-cols-7 items-end gap-2">
            {stats.daily.map(day => (
              <div key={day.day} className="text-center text-xs text-slate-600" aria-label={`${day.day}: ${day.clicks} redirects`}>
                <div className="flex h-24 items-end justify-center">
                  <div className="relative w-full max-w-8 rounded-t bg-indigo-500" style={{ height: Math.max(2, day.clicks / max * 76) }}>
                    <span className="absolute -top-4 left-0 right-0 font-semibold">{day.clicks}</span>
                  </div>
                </div>
                <span className="mt-1 block">{day.day.slice(5)}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">Counts update in batches. Automated requests may be included.</p>
        </section>
      )}
    </article>
  );
}