"use client";

import { useRouter } from "next/navigation";
import { reach } from "./state";

export default function DeepLinkStart() {
  const router = useRouter();
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Step one</h1>
      <p className="mt-2">
        Each later step refuses when opened by its address in a fresh session.
      </p>
      <button
        type="button"
        className="mt-4 rounded bg-black px-4 py-2 text-white"
        onClick={() => {
          reach(2);
          router.push("/practice/deep-link/step-two");
        }}
      >
        Begin
      </button>
    </main>
  );
}
