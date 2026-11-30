"use client";

import { useRouter } from "next/navigation";
import { Gate, reach } from "../state";

export default function StepThree() {
  const router = useRouter();
  return (
    <Gate needs={3} title="Step three" refusal="Start at step one first.">
      <button
        type="button"
        className="mt-4 rounded bg-black px-4 py-2 text-white"
        onClick={() => {
          reach(4);
          router.push("/practice/deep-link/summary");
        }}
      >
        Finish
      </button>
    </Gate>
  );
}
