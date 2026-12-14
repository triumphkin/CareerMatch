import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1>Page not found</h1>
      <p>This address does not have a CareerMatch page.</p>
      <Link href="/" prefetch={false}>Return to overview</Link>
    </>
  );
}
