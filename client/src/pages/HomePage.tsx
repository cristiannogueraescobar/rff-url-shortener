import { useState } from 'react';
import type { FormEvent } from 'react';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

export default function HomePage() {
  const [shortLink, setShortLink] = useState('');
  const [error, setError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const rawUrl = String(form.get('url') ?? '').trim();
    const slug = String(form.get('slug') ?? '').trim();
    const expiry = String(form.get('expiresAt') ?? '');
    const utm = {
      source: String(form.get('utm_source') ?? '').trim(),
      medium: String(form.get('utm_medium') ?? '').trim(),
      campaign: String(form.get('utm_campaign') ?? '').trim(),
    };
    setError('');
    setShortLink('');
    setCopyStatus('');

    try {
      const url = new URL(rawUrl);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
    } catch {
      setError('Enter a valid URL starting with http:// or https://.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/links`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: rawUrl,
          slug: slug || undefined,
          expiresAt: expiry ? new Date(expiry).toISOString() : undefined,
          utm: Object.values(utm).some(Boolean) ? utm : undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not create the link.');
      setShortLink(`${API_URL}/r/${encodeURIComponent(result.slug)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shortLink);
      setCopyStatus('Link copied.');
    } catch {
      setCopyStatus('Could not copy automatically. Select and copy the link.');
    }
  }

  const inputStyle = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2';

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-12 text-slate-900">
      <section className="mx-auto max-w-xl rounded-2xl bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-3xl font-bold">URL Shortener</h1>
        <p className="mt-2 text-slate-600">Turn a long URL into a link that’s easy to share.</p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <label className="block font-medium">
            Destination URL
            <input name="url" type="url" required placeholder="https://example.com" className={inputStyle} />
          </label>
          <label className="block font-medium">
            Custom slug (optional)
            <input name="slug" maxLength={64} placeholder="e.g. my-link" className={inputStyle} />
          </label>
          <label className="block font-medium">
            Expires at (optional, local time)
            <input name="expiresAt" type="datetime-local" className={inputStyle} />
          </label>

          <details className="rounded-lg border border-slate-300 p-3">
            <summary className="cursor-pointer font-medium">
              Campaign tracking (optional)
            </summary>
            <div className="mt-3 space-y-3">
              <label className="block">
                Source
                <input name="utm_source" maxLength={120} placeholder="e.g. newsletter" className={inputStyle} />
              </label>
              <label className="block">
                Medium
                <input name="utm_medium" maxLength={120} placeholder="e.g. email" className={inputStyle} />
              </label>
              <label className="block">
                Campaign
                <input name="utm_campaign" maxLength={120} placeholder="e.g. launch" className={inputStyle} />
              </label>
            </div>
          </details>

          <button type="submit" disabled={loading} className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-60">
            {loading ? 'Creating…' : 'Shorten URL'}
          </button>
          {error && <p role="alert" className="text-red-700">{error}</p>}
        </form>

        {shortLink && (
          <section className="mt-6 rounded-xl bg-slate-100 p-4" aria-label="Your shortened link">
            <a className="break-all font-medium text-blue-700 underline" href={shortLink} target="_blank" rel="noreferrer">{shortLink}</a>
            <button type="button" onClick={copyLink} className="mt-3 block rounded-lg border border-slate-400 px-3 py-1.5">Copy link</button>
            <p role="status" className="mt-2 text-sm text-slate-700">{copyStatus}</p>
          </section>
        )}
      </section>
    </main>
  );
}