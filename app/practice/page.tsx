import Link from "next/link";

const PAGES = [
  {
    href: "/practice/deep-link",
    title: "Deep links that refuse",
    blurb:
      "Three later steps, each with its own address. Opened directly in a fresh session, each refuses with its own message; walked from step one, each shows itself.",
  },
  {
    href: "/practice/table",
    title: "Data table",
    blurb:
      "137 reservations with column sorting, a text filter, page-size control and pagination. The most common real-world automation target.",
  },
  {
    href: "/practice/invoices",
    title: "Marked row actions",
    blurb:
      "Accounts receivable. Every row's button reads the same word — View, Remind, Match — so the only thing telling one row from another is the mark on its control. One list marked with data-testid, one with data-invoice-id, and one marked with nothing at all.",
  },
  {
    href: "/practice/wizard",
    title: "Multi-step wizard",
    blurb:
      "Four steps that carry state forward, free back-navigation, and a review screen that must show what you actually typed.",
  },
  {
    href: "/practice/upload",
    title: "File upload",
    blurb:
      "Attach a travel document. Wrong type or oversized files are rejected with a visible error — the failure path is the interesting one.",
  },
  {
    href: "/practice/autocomplete",
    title: "Autocomplete / typeahead",
    blurb:
      "Airport search with debounced async suggestions, arrow-key navigation, Enter to pick and Escape to dismiss.",
  },
  {
    href: "/practice/feed",
    title: "Infinite scroll",
    blurb:
      "200 deals loaded 20 at a time as you reach the bottom. Rows do not exist in the DOM until you scroll to them.",
  },
  {
    href: "/practice/iframe",
    title: "Form in an iframe",
    blurb:
      "A support ticket form in a same-origin iframe. Fill it inside the frame, then read the ticket reference in the parent page.",
  },
  {
    href: "/practice/todos",
    title: "Hash-routed task list",
    blurb:
      "A single-page task list: Enter adds, filters are #/ links with no page load, an items-left counter, Clear completed. The list and footer only exist after the first item, and the heading and input live in the app's own header inside a section, not in site chrome. Deep link #/completed works.",
  },
  {
    href: "/practice/newsletter",
    title: "Browser-only validation, a dialog over a form, a list of alike rows",
    blurb:
      "A signup form whose email and website fields are checked by the browser alone (its own message, no custom error), a confirm dialog drawn over the whole form, and an archive of six issues where every row shows a number, a title and a Read button.",
  },
  {
    href: "/practice/packing",
    title: "Check, change, check again",
    blurb:
      "A packing list whose counter is on the page from the start — \"0 items packed\" — so a story can read it, add an item with the Add item button, and read it again. The box clears on every add.",
  },
  {
    href: "/practice/hobbies",
    title: "Multi-select checkbox group",
    blurb:
      "A labelled group of hobbies where any number apply. The group label is a plain caption, not a native legend.",
  },
  {
    href: "/practice/location",
    title: "Dependent lists",
    blurb:
      "State then City. The city list is disabled until a state is chosen, and changing the state clears the city.",
  },
  {
    href: "/practice/sibling-lists",
    title: "Lists told apart by where they are",
    blurb:
      "Six link lists of the same kind: three under their own section headings, two in named navigations (Primary, and a Footer that comes after the guides' last heading «Payments»), one inside an unlabelled sidebar with a handled id (#related). Only what surrounds a list tells it apart — never a heading nested in a neighbouring block. ?heading=renamed rewords one heading.",
  },
  {
    href: "/practice/after-the-press",
    title: "After the press",
    blurb:
      "What a press leads to: an answer that lands after a 2-second request, one that appears after a 2-second timer, a saved-settings flash, a result line that is empty until a press fills it, three buttons that each open a different browser dialog, a progress bar whose percentage moves, and a notice dismissed by plain text.",
  },
  {
    href: "/practice/drawn-placeholders",
    title: "Drawn placeholders",
    blurb:
      "Two pick fields with numbered ids and no placeholder attribute: each paints its hint (Choose a region, Choose a depot) inside its own box and points at it with aria-describedby, under one caption shared by both. The second is disabled until the first is chosen.",
  },
  {
    href: "/practice/sort-by-listener",
    title: "Sort by listener",
    blurb:
      "Two tables with the same headers. The first sorts when a header is clicked — a listener bound on each header cell, with no role, no button and no pointer cursor; the second does not sort at all.",
  },
  {
    href: "/practice/twins",
    title: "Twins only an attribute tells apart",
    blurb:
      "The one deliberate exception to sane names: every row has two buttons that both read Go (data-op approve/reject), and two identical link lists differ only by data-region. Nothing a person reads tells them apart.",
  },
];

const VARIANT_LINKS: { variant: string; what: string }[] = [
  { variant: "none", what: "baseline — nothing is mutated" },
  { variant: "id-rotation", what: "ids and data-testid values gain a suffix" },
  { variant: "text-change", what: "submit reads “Find Flights”, heading reads “Flight search”" },
  { variant: "type-change", what: "submit flips between <button> and div[role=button]" },
  { variant: "moved-container", what: "the To field gains two ancestors" },
  { variant: "sibling-reorder", what: "From and To swap places" },
  { variant: "element-removed", what: "the submit control is gone" },
];

export const metadata = {
  title: "Practice pages · SQALOGIC Automation Test Site",
};

export default function PracticeIndex() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">Practice pages</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        Self-contained pages for automation patterns the booking flow does not cover.
        They behave like a normal app — no puzzles, no hidden traps. Every control has a
        sane role and accessible name, with one documented exception on the data table
        page.
      </p>

      <ul className="mt-6 grid gap-4 md:grid-cols-2" data-testid="practice-index">
        {PAGES.map((p) => (
          <li key={p.href} className="card">
            <h2 className="text-base font-semibold">
              <Link
                href={p.href}
                className="text-[color:var(--brand-accent)] hover:underline"
              >
                {p.title}
              </Link>
            </h2>
            <p className="mt-2 text-sm text-slate-600">{p.blurb}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 text-xl font-semibold">Breakage variants</h2>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">
        Named mutations of the search page, selected <strong>per request</strong> by the{" "}
        <code className="rounded bg-slate-100 px-1 text-xs">variant</code> query
        parameter. Nothing is stored server-side, so two runs with different variants
        never see each other&apos;s. These are ordinary client-side links, which is also
        how you can check the variant survives a client-side navigation.
      </p>

      <ul className="mt-4 space-y-2 text-sm" data-testid="variant-links">
        {VARIANT_LINKS.map((v) => (
          <li key={v.variant}>
            <Link
              href={`/search?variant=${v.variant}`}
              className="font-mono text-[color:var(--brand-accent)] hover:underline"
              data-variant-link={v.variant}
            >
              /search?variant={v.variant}
            </Link>
            <span className="text-slate-500"> — {v.what}</span>
          </li>
        ))}
      </ul>

      <p className="mt-4 max-w-2xl text-xs text-slate-500">
        Add <code className="rounded bg-slate-100 px-1">&amp;sticky=1</code> to carry a
        variant across pages via a cookie, and{" "}
        <code className="rounded bg-slate-100 px-1">?delay=off</code> to switch off the
        injected jitter. Full reference in{" "}
        <code className="rounded bg-slate-100 px-1">docs/TEST-CONTROLS.md</code>.
      </p>
    </div>
  );
}
