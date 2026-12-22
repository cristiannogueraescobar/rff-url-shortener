import { useState } from 'react';
import { AnalyticsCard } from '../components/AnalyticsCard';
import { LinkForm } from '../components/LinkForm';
import { readSaved, saveLinks, type SavedLink } from '../lib/links';

export default function HomePage() {
  const [links, setLinks] = useState(readSaved);
  const [notice, setNotice] = useState('');

  function update(next: SavedLink[], success: string) {
    setLinks(next);
    try {
      saveLinks(next);
      setNotice(success);
    } catch {
      setNotice('Link created, but browser storage is unavailable. Analytics access may be lost on refresh.');
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-700 text-lg font-bold text-white" aria-hidden="true">↗</span>
            <h1 className="text-lg font-bold">URL Shortener</h1>
          </div>
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Link workspace</span>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-700">Share with clarity</p>
        <p className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Make every link count.</p>
        <p className="mt-2 max-w-2xl text-sm text-slate-600 sm:text-base">Shorten, organise and understand your links without collecting visitor profiles.</p>

        {notice && <p role="status" className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-sm text-indigo-900">{notice}</p>}

        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <LinkForm onCreated={link => update([link, ...links.filter(item => item.slug !== link.slug)], 'Your short link is ready.')} />

          <section aria-labelledby="links-heading">
            <div className="mb-3 flex items-baseline justify-between">
              <h2 id="links-heading" className="text-xl font-bold">Your links</h2>
              <span className="text-sm text-slate-500">{links.length} saved</span>
            </div>
            <p className="mb-4 text-xs leading-relaxed text-slate-600">Only links created in this browser appear here. Keep this browser’s storage to retain private analytics access.</p>
            <div className="space-y-3">
              {links.length ? links.map(link => (
                <AnalyticsCard
                  key={link.slug}
                  link={link}
                  onForget={() => {
                    if (window.confirm('Forget this link and its analytics key in this browser? The short link will still work.')) {
                      update(links.filter(item => item.slug !== link.slug), 'Link removed from this browser.');
                    }
                  }}
                />
              )) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <p className="font-semibold">No links yet</p>
                  <p className="mt-2 text-sm text-slate-600">Create your first short link to see its destination, status and private click analytics here.</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}