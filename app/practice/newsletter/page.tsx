"use client";

import { useState } from "react";

/*
 * THE BROWSER'S OWN CHECKS, A COVER OVER A FORM, AND A LIST WHOSE EVERY ROW
 * SHOWS THE SAME PARTS (SQALOGIC TestHub, three-checks-1, 2026-11-29).
 *
 *  - Email is `type="email"` and Website `type="url"`, with NO custom error:
 *    a value the browser refuses by its format shows only the browser's own
 *    validation message (its tooltip), and the form does not submit.
 *  - «Subscribe» opens a confirm dialog drawn over the whole form: while it is
 *    open no field of the form can receive a pointer. «Back» closes it.
 *  - The archive lists six issues; every row shows its number, its title and a
 *    «Read» button. Fixed data — identical on every render.
 */
const ISSUES = [
  { n: 41, title: "Waiting for the page, not the clock" },
  { n: 42, title: "One record, every engine" },
  { n: 43, title: "Checks that can fail" },
  { n: 44, title: "The map is the source" },
  { n: 45, title: "Asking instead of guessing" },
  { n: 46, title: "Rows that look alike" },
];

export default function NewsletterPage() {
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const [read, setRead] = useState<number | null>(null);

  return (
    <div className="relative">
      <p className="mb-4 text-sm text-slate-600">
        Sign up for the newsletter. The email and website fields are checked by the
        browser only — a value it refuses shows the browser&apos;s own message and the
        form does not submit. Subscribe asks you to confirm in a dialog drawn over the
        form.
      </p>

      <form
        data-testid="newsletter-form"
        className="max-w-md space-y-3 rounded border border-slate-200 bg-white p-4 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          setConfirming(true);
        }}
      >
        <label className="block text-sm">
          Name
          <input className="input mt-1" name="name" data-testid="newsletter-name" />
        </label>
        <label className="block text-sm">
          Email
          <input
            className="input mt-1"
            type="email"
            name="email"
            data-testid="newsletter-email"
            required
          />
        </label>
        <label className="block text-sm">
          Website
          <input className="input mt-1" type="url" name="website" data-testid="newsletter-website" />
        </label>
        <button type="submit" className="btn-primary" data-testid="newsletter-subscribe">
          Subscribe
        </button>
        {done && (
          <p role="status" data-testid="newsletter-done" className="text-sm text-emerald-700">
            Subscribed.
          </p>
        )}
      </form>

      {confirming && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40"
          data-testid="newsletter-confirm-backdrop"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="newsletter-confirm-title"
            className="rounded bg-white p-4 shadow-lg"
          >
            <h2 id="newsletter-confirm-title" className="text-lg font-medium">
              Confirm subscription
            </h2>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  setConfirming(false);
                  setDone(true);
                }}
              >
                Confirm
              </button>
              <button type="button" className="btn-ghost" onClick={() => setConfirming(false)}>
                Back
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="mt-6 max-w-md">
        <h2 className="text-lg font-medium">Archive</h2>
        <ul aria-label="Issues" className="mt-2 divide-y divide-slate-200 rounded border border-slate-200 bg-white">
          {ISSUES.map((i) => (
            <li key={i.n} data-testid={`issue-${i.n}`} className="flex items-center justify-between p-2 text-sm">
              <span data-testid="issue-number">#{i.n}</span>
              <span data-testid="issue-title" className="flex-1 px-3">
                {i.title}
              </span>
              <button type="button" className="btn-ghost" data-testid="issue-read" onClick={() => setRead(i.n)}>
                Read
              </button>
            </li>
          ))}
        </ul>
        {read !== null && (
          <p role="status" data-testid="issue-reading" className="mt-2 text-sm">
            Reading issue #{read}
          </p>
        )}
      </section>
    </div>
  );
}
