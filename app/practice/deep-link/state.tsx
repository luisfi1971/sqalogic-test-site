"use client";

/*
 * DEEP LINKS THAT REFUSE WITHOUT STATE — the general class of planner case
 * 10.2 («open a later step directly, see it refuse»), on pages that share no
 * word with a booking flow. The state lives in sessionStorage, so a fresh
 * session opening a later step by its address sees that step's refusal; a
 * session that walked from the start sees the step itself.
 */
import Link from "next/link";
import { useSyncExternalStore } from "react";

const KEY = "practice-deep-link-step";

export function reached(): number {
  if (typeof window === "undefined") return 0;
  return Number(window.sessionStorage.getItem(KEY) ?? "0");
}

export function reach(step: number) {
  window.sessionStorage.setItem(KEY, String(Math.max(step, reached())));
}

export function Gate(props: {
  needs: number;
  refusal: string;
  title: string;
  children: React.ReactNode;
}) {
  /* Read on the client only: the server has no session, and renders nothing until it is read. */
  const step = useSyncExternalStore(
    () => () => {},
    () => reached(),
    () => null,
  );
  if (step === null) return null;
  const ready = step >= props.needs;
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-semibold">{props.title}</h1>
      {ready ? (
        props.children
      ) : (
        <div className="mt-4">
          <p role="status">{props.refusal}</p>
          <Link className="underline" href="/practice/deep-link">
            Go to step one
          </Link>
        </div>
      )}
    </main>
  );
}
