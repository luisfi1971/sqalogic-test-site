"use client";

import { useEffect, useRef, useState } from "react";

/*
 * THREE WAYS A TESTER ENTERS A DATE (SQALOGIC TestHub, date-door-1, 2026-11-29):
 * typing it into a field that says its format, selecting the year and the month
 * from the picker's own choosers and pressing the day, or paging month by month.
 * Each control below offers the way its caption says — and the paging one offers
 * ONLY paging — so a date forty years back is one typed value, two choices and a
 * press, or 487 pages. The chosen dates are echoed in `date-ways-result`.
 * Deterministic: no `Date.now()` — every picker opens on October 2026.
 */
const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const OPENS_ON = { y: 2026, m: 9 }; // October 2026, month 0-based
const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

function DayGrid({ y, m, pick }: { y: number; m: number; pick: (v: string) => void }) {
  const days = new Date(y, m + 1, 0).getDate();
  return (
    <div className="mt-2 grid grid-cols-7 gap-1">
      {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
        <button
          key={d}
          type="button"
          data-iso={iso(y, m, d)}
          className="h-8 rounded text-sm hover:bg-slate-100"
          onClick={() => pick(iso(y, m, d))}
        >
          {d}
        </button>
      ))}
    </div>
  );
}

function Paging({ y, m, go }: { y: number; m: number; go: (y: number, m: number) => void }) {
  return (
    <div className="flex items-center justify-between">
      <button type="button" aria-label="Previous month" onClick={() => go(m === 0 ? y - 1 : y, (m + 11) % 12)}>
        ‹
      </button>
      <span className="text-sm font-semibold">
        {MONTHS[m]} {y}
      </span>
      <button type="button" aria-label="Next month" onClick={() => go(m === 11 ? y + 1 : y, (m + 1) % 12)}>
        ›
      </button>
    </div>
  );
}

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open, close]);
  return ref;
}

/** SELECTING — the panel offers a year chooser and a month chooser beside its paging. */
function ChooserPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(OPENS_ON);
  const ref = useOutside(open, () => setOpen(false));
  return (
    <div className="relative" ref={ref} data-testid="dob-picker">
      <button
        type="button"
        className="input text-left"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Date of birth"
        onClick={() => {
          setAt(OPENS_ON);
          setOpen((o) => !o);
        }}
      >
        {value || "Pick a date"}
      </button>
      {open && (
        <div role="dialog" aria-label="Choose a date of birth" className="absolute z-20 mt-1 w-80 rounded-md border bg-white p-3 shadow-lg">
          <div className="mb-2 flex gap-2">
            <select aria-label="Year" value={at.y} onChange={(e) => setAt({ y: Number(e.target.value), m: at.m })}>
              {Array.from({ length: 101 }, (_, i) => 1930 + i).map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <select aria-label="Month" value={at.m} onChange={(e) => setAt({ y: at.y, m: Number(e.target.value) })}>
              {MONTHS.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <Paging y={at.y} m={at.m} go={(y, m) => setAt({ y, m })} />
          <DayGrid
            y={at.y}
            m={at.m}
            pick={(v) => {
              onChange(v);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

/** TYPING — a masked field that says its format (MM/DD/YYYY); focusing it also opens a calendar. */
function TypedField({ onChange }: { onChange: (v: string) => void }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(OPENS_ON);
  const ref = useOutside(open, () => setOpen(false));
  const take = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    const masked = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)].filter((p) => p !== "").join("/");
    setText(masked);
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(masked);
    if (m) onChange(`${m[3]}-${m[1]}-${m[2]}`);
  };
  return (
    <div className="relative" ref={ref} data-testid="start-date">
      <input
        id="start-date-input"
        className="input"
        placeholder="MM/DD/YYYY"
        aria-label="Start date"
        value={text}
        onFocus={() => setOpen(true)}
        onChange={(e) => take(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Tab" || e.key === "Escape") setOpen(false);
        }}
      />
      {open && (
        <div role="dialog" aria-label="Choose a start date" className="absolute z-20 mt-1 w-72 rounded-md border bg-white p-3 shadow-lg">
          <Paging y={at.y} m={at.m} go={(y, m) => setAt({ y, m })} />
          <DayGrid
            y={at.y}
            m={at.m}
            pick={(v) => {
              const [y, mo, d] = v.split("-");
              setText(`${mo}/${d}/${y}`);
              onChange(v);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

/** STEPPING — paging only: no chooser, no typing. */
function PagingPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(OPENS_ON);
  const ref = useOutside(open, () => setOpen(false));
  return (
    <div className="relative" ref={ref} data-testid="return-date">
      <button
        type="button"
        className="input text-left"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Return date"
        onClick={() => {
          setAt(OPENS_ON);
          setOpen((o) => !o);
        }}
      >
        {value || "Pick a date"}
      </button>
      {open && (
        <div role="dialog" aria-label="Choose a return date" className="absolute z-20 mt-1 w-72 rounded-md border bg-white p-3 shadow-lg">
          <Paging y={at.y} m={at.m} go={(y, m) => setAt({ y, m })} />
          <DayGrid
            y={at.y}
            m={at.m}
            pick={(v) => {
              onChange(v);
              setOpen(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function DateWaysPage() {
  const [dob, setDob] = useState("");
  const [start, setStart] = useState("");
  const [back, setBack] = useState("");
  return (
    <div>
      <h1 className="text-2xl font-semibold">Dates, three ways</h1>
      <p className="mt-2 text-sm text-slate-600">
        Type a date, choose its year and month, or page to it month by month.
      </p>
      <form className="mt-4 grid max-w-md gap-4" onSubmit={(e) => e.preventDefault()}>
        <div>
          <span className="label">Date of birth</span>
          <ChooserPicker value={dob} onChange={setDob} />
        </div>
        <div>
          <label htmlFor="start-date-input" className="label">
            Start date
          </label>
          <TypedField onChange={setStart} />
        </div>
        <div>
          <span className="label">Return date</span>
          <PagingPicker value={back} onChange={setBack} />
        </div>
      </form>
      <p className="mt-4 text-sm" role="status" data-testid="date-ways-result">
        Date of birth: {dob || "—"} · Start date: {start || "—"} · Return date: {back || "—"}
      </p>
    </div>
  );
}
