import Link from "next/link";
import { Navigation } from "./navigation";

export function Brand() {
  return (
    <Link className="brand" href="/" prefetch={false}>
      <svg width="30" height="26" viewBox="0 0 30 26" fill="none" aria-hidden="true">
        <path d="M3 21 7 11M11 21l6-14M20 21l7-18" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
      </svg>
      CareerMatch
    </Link>
  );
}

export function Header() {
  return (
    <header id="top" className="site-header">
      <div className="shell-container header-content">
        <Brand />
        <Navigation />
      </div>
    </header>
  );
}
