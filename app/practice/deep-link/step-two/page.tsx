"use client";

import { useRouter } from "next/navigation";
import { Gate, reach } from "../state";

export default function StepTwo() {
  const router = useRouter();
  return (
    <Gate needs={2} title="Step two" refusal="Start at step one first.">
      <button
        type="button"
        className="mt-4 rounded bg-black px-4 py-2 text-white"
        onClick={() => {
          reach(3);
          router.push("/practice/deep-link/step-three");
        }}
      >
        Continue
      </button>
    </Gate>
  );
}
