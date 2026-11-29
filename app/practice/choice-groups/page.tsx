"use client";

/**
 * CHOICE GROUPS — a stable test-bed page for radios and checkboxes whose only
 * relation to their question is the GROUP they sit in (SQALOGIC TestHub, branch
 * every-control, 2026-11-29).
 *
 * Three groups, each asked a different way, and the options of two of them say
 * the same words («Yes», «No»), so only the group tells them apart:
 *
 *   - «Seat preference» is a fieldset whose legend names it;
 *   - «Newsletter» is a role=radiogroup named through aria-labelledby;
 *   - «Contact by» is a set of checkboxes sharing one name, under a caption
 *     div — no fieldset, no role: the group HTML itself defines by name;
 *   - «Travel insurance» is the same shape with radios and «Yes» / «No»;
 *   - «Meal» is a set grouped by name inside a LIST ITEM — a box with a role of
 *     its own that is no group.
 *
 * Each change writes the result line, so a test can check what it chose.
 * Not linked from the /practice index (as /practice/region-twins): an index
 * entry is a new record on a page the corpus re-learn reads.
 */
import { useState } from "react";

export default function ChoiceGroupsPage() {
  const [said, setSaid] = useState("nothing yet");
  const pick = (group: string, value: string) => setSaid(`${group}: ${value}`);
  return (
    <div>
      <h1 className="text-2xl font-semibold">Choice groups</h1>

      <fieldset className="mt-4 rounded border border-slate-200 p-3">
        <legend className="px-1 text-sm font-medium">Seat preference</legend>
        {["Window", "Aisle"].map((v) => (
          <label key={v} className="mr-4 inline-flex items-center gap-2 text-sm">
            <input type="radio" name="seat-preference" onChange={() => pick("Seat preference", v)} />
            {v}
          </label>
        ))}
      </fieldset>

      <div className="mt-4">
        <p id="newsletter-question" className="text-sm font-medium">
          Newsletter
        </p>
        <div role="radiogroup" aria-labelledby="newsletter-question" className="mt-1 flex gap-4 text-sm">
          {["Yes", "No"].map((v) => (
            <label key={v} className="inline-flex items-center gap-2">
              <input type="radio" name="newsletter" onChange={() => pick("Newsletter", v)} />
              {v}
            </label>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <div className="label">Contact by</div>
        <div className="mt-1 flex gap-4 text-sm">
          {["Email", "Phone"].map((v) => (
            <label key={v} className="inline-flex items-center gap-2">
              <input type="checkbox" name="contact" onChange={() => pick("Contact by", v)} />
              {v}
            </label>
          ))}
        </div>
      </div>

      <div className="mt-4">
        <div className="label">Travel insurance</div>
        <div className="mt-1 flex gap-4 text-sm">
          {["Yes", "No"].map((v) => (
            <label key={v} className="inline-flex items-center gap-2">
              <input type="radio" name="insurance" onChange={() => pick("Travel insurance", v)} />
              {v}
            </label>
          ))}
        </div>
      </div>

      {/* A group whose box is a LIST ITEM — a role of its own, not a group (round 4). */}
      <ul className="mt-4 list-none p-0">
        <li className="text-sm">
          <div className="label">Meal</div>
          {["Standard", "Vegetarian"].map((v) => (
            <label key={v} className="mr-4 inline-flex items-center gap-2">
              <input type="radio" name="meal" onChange={() => pick("Meal", v)} />
              {v}
            </label>
          ))}
        </li>
      </ul>

      <p className="mt-4 text-sm" data-testid="choice-result" aria-live="polite">
        Chosen: {said}
      </p>
    </div>
  );
}
