"use client";

import Link from "next/link";

export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <section role="alert">
      <h1>Something went wrong</h1>
      <p>This page could not be displayed. No search has been started.</p>
      <button type="button" onClick={reset}>Try again</button>{" "}
      <Link href="/" prefetch={false}>Return to overview</Link>
    </section>
  );
}
