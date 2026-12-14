"use client";

export default function EvaluationError({ reset }: { reset: () => void }) {
  return <section>
    <h1>Evaluation unavailable</h1>
    <p>The saved evaluation could not be displayed.</p>
    <button onClick={reset}>Try again</button>
  </section>;
}
