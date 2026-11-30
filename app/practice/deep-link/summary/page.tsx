"use client";

import { Gate } from "../state";

export default function Summary() {
  return (
    <Gate needs={4} title="Summary" refusal="Nothing to summarise yet.">
      <p className="mt-4">All three steps are done.</p>
    </Gate>
  );
}
