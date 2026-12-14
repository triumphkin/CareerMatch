"use client";

import Link from "next/link";

export default function DemoError({ reset }: { reset: () => void }) {
  return <section role="alert"><h1>Something went wrong</h1><p>Your saved session can be restored.</p><button onClick={reset}>Try again</button> <Link href="/" prefetch={false}>Return to overview</Link></section>;
}
