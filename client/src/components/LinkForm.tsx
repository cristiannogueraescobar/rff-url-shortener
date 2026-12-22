import { useState } from 'react';
import type { FormEvent } from 'react';
import { request, type SavedLink } from '../lib/links';

const inputStyle = 'mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100';

export function LinkForm({ onCreated }: { onCreated: (link: SavedLink) => void }) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const value = (key: string) => String(fields.get(key) ?? '').trim();
    setError('');

    try {
      const url = new URL(value('url'));
      if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Enter a valid HTTP or HTTPS URL.');
      }

      const expiry = value('expiresAt');
      if (expiry && new Date(expiry).getTime() <= Date.now()) {
        throw new Error('Expiration must be in the future.');
      }

      const utm = Object.fromEntries(
        ['source', 'medium', 'campaign', 'term', 'content']
          .map(key => [key, value(`utm_${key}`)])
          .filter(([, text]) => text)
      );

      setLoading(true);
      const link = await request<SavedLink>('/api/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: value('url'),
          slug: value('slug') || undefined,
          expiresAt: expiry ? new Date(expiry).toISOString() : undefined,
          utm: Object.keys(utm).length ? utm : undefined,
        }),
      });

      onCreated(link);
      form.reset();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-xl font-bold">Create a short link</h2>
      <p className="mt-1 text-sm text-slate-600">Turn any long URL into something easy to share.</p>

      <form className="mt-5 space-y-4" onSubmit={submit}>
        <label className="block text-sm font-semibold">
          Destination URL
          <input name="url" type="url" required maxLength={4000} placeholder="https://example.com" className={inputStyle} />
        </label>
        <label className="block text-sm font-semibold">
          Custom slug (optional)
          <input name="slug" maxLength={64} placeholder="summer-sale" className={inputStyle} />
        </label>
        <label className="block text-sm font-semibold">
          Expiration (optional, local time)
          <input name="expiresAt" type="datetime-local" className={inputStyle} />
        </label>
        <details className="rounded-xl border border-slate-200 p-4">
          <summary className="cursor-pointer text-sm font-semibold">Campaign tracking (UTM)</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {['source', 'medium', 'campaign', 'term', 'content'].map(key => (
              <label key={key} className="block text-sm capitalize">
                {key}
                <input name={`utm_${key}`} maxLength={120} className={inputStyle} />
              </label>
            ))}
          </div>
        </details>
        <button type="submit" disabled={loading} className="w-full rounded-xl bg-indigo-700 px-5 py-3 font-semibold text-white hover:bg-indigo-800 disabled:opacity-60">
          {loading ? 'Creating…' : 'Shorten URL'}
        </button>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      </form>
    </section>
  );
}