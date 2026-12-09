"use client";

/**
 * ICON TOOLBAR — a stable test-bed page for controls that carry NO name and NO
 * handle of their own (SQALOGIC TestHub, branch every-control-3, 2026-11-29).
 *
 * Five icon-only buttons. None has an aria-label, a title, an id, a name, a
 * data-* attribute or visible text: every computed accessible name is EMPTY.
 * What tells them apart is only what a real application gives a tool:
 *
 *   - «bold» and «italic» are identical in tag, class and markup — only their
 *     PLACE in the toolbar tells them apart;
 *   - «delete» differs from them by its CLASS alone;
 *   - «more» shows only an aria-hidden GLYPH (⋯), no icon element;
 *   - «undo» sits in a second toolbar, identical to «bold» in everything but the
 *     toolbar it is in (its containment).
 *
 * Each press writes the result line, so a test can check what it pressed.
 * The density toggle on /practice/table is the single such control a real page
 * carries; this page is the class on its own, so non-regression does not depend
 * on that one button.
 *
 * Deliberately NOT linked from the /practice index (as /practice/region-twins):
 * an index entry is a new record on a page the corpus re-learn reads. Stories
 * open it by its path.
 */
import { useState } from "react";

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
      <path d={d} />
    </svg>
  );
}

const SQUARE = "M3 3h10v10H3z";
const SLANT = "M6 3h7v2H9.5l-2 6H10v2H3v-2h3.5l2-6H6z";
const CROSS = "M4 4l8 8M12 4l-8 8";
const ARROW = "M3 8l4-4v3h6v2H7v3z";

export default function IconToolbarPage() {
  const [pressed, setPressed] = useState("nothing yet");
  return (
    <div>
      <h1 className="text-2xl font-semibold">Icon toolbar</h1>
      <p className="mt-2 text-sm text-slate-600">
        Every button below shows only an icon. None of them has a name.
      </p>

      <div role="toolbar" className="mt-4 flex gap-2">
        <button type="button" className="btn-ghost px-3" onClick={() => setPressed("bold")}>
          <Icon d={SQUARE} />
        </button>
        <button type="button" className="btn-ghost px-3" onClick={() => setPressed("italic")}>
          <Icon d={SLANT} />
        </button>
        <button
          type="button"
          className="btn-ghost px-3 text-red-700"
          onClick={() => setPressed("delete")}
        >
          <Icon d={CROSS} />
        </button>
        <button type="button" className="btn-ghost px-3" onClick={() => setPressed("more")}>
          <span aria-hidden="true">⋯</span>
        </button>
      </div>

      <div role="toolbar" className="mt-2 flex gap-2">
        <button type="button" className="btn-ghost px-3" onClick={() => setPressed("undo")}>
          <Icon d={ARROW} />
        </button>
      </div>

      <p className="mt-4 text-sm" data-testid="toolbar-result" aria-live="polite">
        Pressed: {pressed}
      </p>
    </div>
  );
}
