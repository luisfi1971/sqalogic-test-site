# Test controls

Two knobs the site exposes to automation, both selected **per request** and both
**off by default**. A request with no `variant=` and no `delay=` behaves exactly
as this site always has — including the global "Simulate New Release" counter,
which is untouched by everything on this page.

| Knob | Query parameter | Cookie (opt-in) | Default |
| --- | --- | --- | --- |
| Breakage variant | `?variant=<name>` | `sqa_variant` | `none` |
| Injected jitter | `?delay=<spec>` | `sqa_delay` | current random behaviour |

A launcher listing every variant as a real link lives at **`/practice`**.

---

## 1. Breakage variants

### URL form

```
https://<host>/search?variant=<name>
https://<host>/search?variant=<name>&sticky=1     # also mirror into a cookie
```

`<name>` is one of:

| Name | What changes on `/search` |
| --- | --- |
| `none` | Nothing. Explicit baseline. Also what an unknown name resolves to. |
| `id-rotation` | Every `id` and `data-testid` on the search form gains the suffix `r2b9`: `search-submit` → `search-submit-r2b9`, `search-from` → `search-from-r2b9`, `search-to` → `search-to-r2b9`, `search-form` → `search-form-r2b9`, and the passenger counter's `id` gains `_r2b9`. Roles, labels and visible text are untouched. |
| `text-change` | The submit control reads **Find Flights** and the page heading reads **Flight search**. Nothing else moves. |
| `type-change` | The submit control is rendered as the *opposite* element type from whatever the current release renders — real `<button>` ↔ `<div role="button">`. Its role (`button`) and accessible name are identical either way, so only a tag-name-based locator breaks. |
| `moved-container` | The **To** field keeps its label, role and accessible name but gains two ancestors: `form > section[data-section="route-details"] > fieldset > div`. Structural / XPath locators anchored on the old chain break. |
| `sibling-reorder` | **From** and **To** swap places in the DOM (and on screen). Ordinal binding — "the second combobox in the form" — now selects the wrong field. |
| `element-removed` | The submit control is not rendered at all. With this variant the search form cannot be submitted from the page; that is the point. |

The resolved name is echoed on the page wrapper as `data-variant="<name>"`, in the
HTML and in the RSC payload, so a run can assert which variant it actually got
rather than assuming.

### Why per-request, and why not a rewriting proxy

- **No server-side state.** The variant is read from the request (query string,
  then cookie) inside the `/search` Server Component and passed down as a prop.
  Nothing is stored between requests, so two concurrent runs with different
  variants cannot see each other's — verified with interleaved concurrent
  requests, 12 each, zero cross-talk.
- **It survives client-side navigation.** `/search` is a Server Component, so the
  variant is part of the RSC flight payload (`content-type: text/x-component`,
  carrying `{"variant":"…"}`), not only the initial HTML document. An HTML
  rewriting proxy mutates the document and misses `?_rsc=` responses entirely,
  which is why a client-side navigation used to serve an unmutated tree.
- **Unknown values never throw.** `?variant=whatever` resolves to `none`.

### Stickiness (`&sticky=1`)

By default nothing is persisted — the variant applies to the request that asked
for it and leaves no residue. Add `&sticky=1` and the value is mirrored into the
`sqa_variant` cookie (path `/`, SameSite=Lax, session lifetime) so it survives
navigations that drop the query string:

```
/search?variant=moved-container&sticky=1   # set
/search                                    # still moved-container
/search?variant=text-change                # query always outranks the cookie
/search?variant=none&sticky=1              # clear
```

The cookie lives in a browser profile, so separate browser contexts still cannot
collide. Two runs sharing one profile can — use the query parameter for those.

### Scope

Variants affect **`/search`**, the long-booking wizard pages
(**`/booking/passenger`**, **`/booking/seats`**, **`/booking/extras`**,
**`/booking/review`**), **`/payment`** and **`/confirmation`**. To bring another
page in: make its `page.tsx` a Server Component, resolve the variant with
`parseVariant` from `app/lib/testControls.ts` exactly as `app/search/page.tsx`
does, and hand it to the client component as a prop. Resolving it in a client
component instead would put it back outside the RSC payload, which is the bug
this design exists to avoid. Derive `tid`/`rid` with `variantIds()` from the
same module.

Because in-page navigation drops the query string, a run that wants one variant
across the whole chain should enter with `&sticky=1`
(e.g. `/search?variant=id-rotation&sticky=1`) so every subsequent page resolves
the same value from the cookie.

### The long booking wizard (~40 interactable steps)

`search → results ("Full booking" on a row) → /booking/passenger →
/booking/seats → /booking/extras → /booking/review → /payment → /confirmation`.

Draft state crosses the wizard pages via React context (`useWizard` in
`app/providers.tsx`); the review step folds it into the classic `pending`
booking that `/payment` and `/confirmation` have always consumed. The classic
short flow (`Select` → `/book` → `/payment`) is untouched.

Per-page hooks (all rotate under `id-rotation`; every page echoes
`data-variant` on its wrapper and renders `[data-testid="booking-steps"]`):

| Page | Key testids | Designated `element-removed` | `sibling-reorder` swap | `moved-container` target |
| --- | --- | --- | --- | --- |
| `/booking/passenger` | `passenger-form`, `passenger-title`, `passenger-first-name`, `passenger-last-name`, `passenger-birth-date`, `passenger-passport`, `passenger-nationality`, `passenger-email`, `passenger-phone`, `passenger-frequent-flyer`, `passenger-emergency-name`, `passenger-emergency-phone`, `passenger-errors`, `passenger-error-<field>`, `passenger-flight-summary`, `passenger-continue` | emergency phone input (validation then blocks the flow) | first ↔ last name | passport field → `section[data-section="identity"] > fieldset` |
| `/booking/seats` | `seats-grid`, `seat-<rowcol>` (e.g. `seat-3C`), `seats-selected`, `seats-remaining`, `seats-total`, `seats-error`, `seats-continue` | selected-seat indicator | selected ↔ remaining tiles | grid → `section[data-section="cabin"] > div` |
| `/booking/extras` | `extras-baggage-none/one/two`, `extras-meal`, `extras-insurance-yes/no`, `extras-priority`, `extras-wifi`, `extras-addons-total`, `extras-total`, `extras-continue` | meal select | baggage ↔ meal groups | insurance group → `section[data-section="coverage"] > fieldset` |
| `/booking/review` | `review-flight`, `review-route`, `review-date`, `review-passenger`, `review-passport`, `review-nationality`, `review-email`, `review-seat`, `review-baggage`, `review-meal`, `review-insurance`, `review-addons`, `review-total`, `review-continue` | seat row | flight ↔ passenger blocks | total row → `section[data-section="pricing"] > div` |
| `/payment` | `payment-total`, `payment-card`, `payment-name`, `payment-expiry`, `payment-cvv` (release < 2 only; shadow DOM after), `payment-error`, `pay-submit` | pay control | expiry ↔ CVV | card number field → `section[data-section="card-details"] > fieldset` |
| `/confirmation` | `booking-ref`, `confirm-flight`, `confirm-passenger`, `confirm-seat`, `confirm-total` | seat row | passenger ↔ seat rows | reference row → `section[data-section="record"] > div` |

`text-change` rewrites each page's heading and primary CTA copy;
`type-change` flips the primary CTA `<button>` ↔ `div[role="button"]`
(on `/confirmation`, `<a>` ↔ `span[role="link"]`). Card number, expiry and CVV
on `/payment` are input-masked (groups of four / auto-`MM/YY` slash / digits
only); typing unmasked values normalises to the masked form.

### Relationship to "Simulate New Release"

Unchanged and untouched. The global `release` counter in Supabase and the amber
header button still rotate ids, deepen wrappers and flip the submit element on
their own schedule for every visitor. Variants sit *on top* of whatever the
current release renders — that is why `type-change` is defined as a flip rather
than an absolute state.

One overlap worth knowing: on **even** release numbers the baseline submit label
is already `Find Flights`, so `text-change` produces no delta on that one string.
It always changes the heading to `Flight search`, so the variant is observable in
every release.

---

## 2. Determinism switch

`randomDelay()` injects jitter before the search submit navigates. It is good for
demoing flakiness and useless for measuring a pass rate, so it can be pinned:

```
/search?delay=off        # resolve immediately
/search?delay=250        # always wait exactly 250 ms (0–10000, capped)
/search?delay=seed:42    # same distribution as today, from a seeded PRNG
/search                  # unchanged: Math.random(), scaled by the release counter
/search?delay=off&sticky=1   # mirror into the sqa_delay cookie
```

- Omitting `delay` reproduces the historical behaviour byte for byte, including
  the "no delay below release 2" rule.
- `off` and a fixed value apply regardless of the release number.
- `seed:<n>` only affects the *value* of the jitter, not whether it happens: at
  release 1 there is still no delay, exactly as today.
- Measured on a production build: `?delay=1500` → 1547 ms to reach `/results`;
  `?delay=off` → 22 ms.

The mode is read from `window.location.search` at the moment `randomDelay()` is
called, then from the `sqa_delay` cookie. Nothing is cached, so two tabs on two
different `?delay=` values behave differently.

---

## 3. Practice pages

Self-contained pages under `/practice`, linked from the header and the home page,
covering automation archetypes the booking flow does not exercise.

| Route | Archetype | Notable hooks |
| --- | --- | --- |
| `/practice/table` | Data table — 137 rows, sortable columns, text filter, page-size selector, pagination | `[data-testid="reservations-table"]`, `[data-testid="table-filter"]`, `[data-sort-key]`, `th[aria-sort]`, `[data-testid="table-page-indicator"]` |
| `/practice/icon-toolbar` | Five icon-only buttons with empty names, told apart only by place, class, an `aria-hidden` glyph or their toolbar (not linked from `/practice`) | `[data-testid="toolbar-result"]` |
| `/practice/choice-groups` | Radios and checkboxes told apart only by their group: a fieldset with a legend, a `role=radiogroup` named by `aria-labelledby`, two name-grouped sets under a caption, one inside a list item, and two whose box opens with a control (named by `aria-labelledby`, and by the caption before it) (two of them offer «Yes» / «No»; not linked from `/practice`) | `[data-testid="choice-result"]` |
| `/practice/invoices` | Marked row actions — three lists whose row action reads the same word on every row (`View` ×12, `Remind` ×11, `Match` ×10). The action's mark is the only thing separating the rows | `[data-testid="invoice-register"]`, `[data-testid^="invoice-view-"]`, `[data-testid="reminder-list"]`, `button[data-invoice-id]`, `[data-testid="unallocated-receipts"]`, `[data-testid="ar-last-action"]` |
| `/practice/wizard` | 4-step wizard carrying state, per-step validation, free back-navigation, review step | `[data-testid="wizard-panel"][data-step]`, `[data-testid="wizard-errors"]`, `[data-review]`, `[data-testid="wizard-reference"]` |
| `/practice/upload` | File upload with a validation failure path (wrong extension, over 2 MB, nothing attached) | `[data-testid="upload-input"]`, `[data-testid="upload-error"]`, `[data-testid="upload-attached"]`, `[data-testid="upload-ok"]` |
| `/practice/autocomplete` | Async typeahead, ~300 ms debounce, arrow keys / Enter / Escape, `role=combobox` + `aria-activedescendant` | `[data-testid="autocomplete-input"]`, `#ac-listbox [role="option"]`, `[data-testid="autocomplete-loading"]` |
| `/practice/feed` | Infinite scroll — 200 items, 20 at a time, IntersectionObserver; rows do not exist in the DOM until scrolled | `[data-testid="deal-feed"]`, `[data-deal-id]`, `[data-testid="feed-count"]`, `[data-testid="feed-end"]` |
| `/practice/iframe` | Form inside a same-origin iframe at `/embed/support`; the parent picks up the ticket reference via `postMessage` | `#support-frame`, inside the frame `[data-testid="support-form"]`, in the parent `[data-testid="parent-ticket-ref"]` |
| `/practice/date-ways` | Three ways a tester enters a date — «Date of birth» opens a picker whose panel offers a **Year** and a **Month** `<select>` beside its paging (selecting), «Start date» is a masked text field with placeholder `MM/DD/YYYY` that also opens a calendar on focus (typing), «Return date» offers paging only (stepping). Every picker opens on October 2026 (not linked from `/practice`) | `[data-testid="dob-picker"]`, `[data-testid="start-date"]` (`#start-date-input`), `[data-testid="return-date"]`, `[data-iso]`, `[data-testid="date-ways-result"]` |
| `/practice/packing` | Check, change, check again — a counter on the page from the first render ("0 items packed"), an Item box and an Add item button; the box clears on every add | `[data-testid="packing-count"]` (`role=status`), `#packing-item`, `ul[aria-label="Packed items"]` |
| `/practice/newsletter` | Browser-only constraint validation (`type=email`, `type=url`, no custom error — the browser's own `validationMessage`), a confirm dialog drawn over the whole form (no field receives a pointer while it is open; «Back» closes it), and an archive whose six rows each show a number, a title and a «Read» button | `[data-testid="newsletter-email"]`, `[data-testid="newsletter-website"]`, `[data-testid="newsletter-confirm-backdrop"]`, `[role="dialog"]`, `ul[aria-label="Issues"] li`, `[data-testid="issue-title"]`, `[data-testid="issue-read"]` |

All fixtures are pure functions of a fixed seed (`app/practice/data.ts`) — no
`Math.random()`, no `Date.now()` — so rows are identical on every render and in
every run.

### Row actions that read the same on every row

`/practice/invoices` is the only page here whose repeated element cannot be
addressed by what a person reads. Every other list on this site distinguishes its
rows by their contents — a seat says `1A`, a flight says `04:18 → 06:36`, a deal
says `Deal #7`. An invoice register says **View** twelve times, because a button
reading "View INV-2044" would be a worse product.

Three lists, and the third matters as much as the first two:

| Section | Rows | Action text | Mark on the action |
| --- | --- | --- | --- |
| Outstanding invoices | 12 (`<table>`) | `View` | `data-testid="invoice-view-INV-2041"` … |
| Payment reminders due | 11 (`<ul>`) | `Remind` | `data-invoice-id="INV-3155"` … — **no `data-testid`** |
| Unallocated receipts | 10 (`<div>` stack, no list semantics) | `Match` | **none** |

The middle one is the realistic case. `data-testid` exists only where somebody
wrote tests first; every other application keys its rows with whatever its
framework or its developers chose — `data-id`, `data-row-id`, `data-key`,
`data-invoice-id` — and `/practice/feed` already does the same thing with
`data-deal-id`.

The last one is the honest negative, and the absence is the domain rather than a
puzzle: an unallocated receipt has no invoice to key it by, which is the entire
reason it is in that list. A tool asked to offer a way of picking one of those
ten buttons must offer nothing.

Two further properties of that list, both measured off the rendered page rather
than intended:

- the **received date** and the **amount** are distinct across all ten rows, so
  those parts of the row remain addressable by what they show — the refusal is
  about the action, not about the list;
- the **payer name** is not: ten receipts carry four distinct names, because
  repeat payers are exactly who forgets to quote an invoice number. A person's
  name identifies nobody, which is the reason applications mark rows at all.

### The one deliberately unlabelled control

`/practice/table` has a single icon-only button that toggles row density:

```html
<button type="button" data-control="density"><span aria-hidden="true">≡</span></button>
```

It has no `aria-label`, no `title`, and its only content is `aria-hidden`, so its
computed accessible name is **empty**. This is intentional: a real, legitimately
hard locator case, present once on a working page so it can be tested on purpose
rather than tripped over. Outside it and the page below, every control on every
page has a sane role and accessible name.

### Icon-only controls told apart by place, class and glyph — `/practice/icon-toolbar`

Five icon-only buttons, none with an `aria-label`, `title`, `id`, `name`,
`data-*` attribute or text — every accessible name is empty. `bold` and
`italic` differ **only by their place** in the toolbar; `delete` only by its
**class**; `more` shows only an `aria-hidden` **glyph** (`⋯`); `undo` sits in a
**second toolbar** and differs from `bold` only by its containment. Each press
writes `Pressed: <which>` to `[data-testid="toolbar-result"]`, so a test can
check what it pressed. Not linked from `/practice`; open it by its path.

---

## Quick reference

```
/search?variant=none|id-rotation|text-change|type-change|moved-container|sibling-reorder|element-removed
/search?variant=<name>&sticky=1
/search?delay=off|<ms>|seed:<n>
/search?delay=<spec>&sticky=1
/practice
```
