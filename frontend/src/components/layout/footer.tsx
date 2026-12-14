import Link from "next/link";
import { Brand } from "./header";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="shell-container footer-content">
        <Brand />
        <nav aria-label="Footer">
          <Link href="/">For job seekers</Link>
          <Link href="/?view=recruiters">For recruiters</Link>
          <Link href="/demo" prefetch={false}>
            Try V1
          </Link>
          <Link href="/evaluation">Evaluation</Link>
          <Link href="/about">About & résumé</Link>
          <a href="#top">Back to top ↑</a>
        </nav>
        <p>A CareerMatch concept by Arjun Singh</p>
        <p>Illustrative profiles, listings and notifications</p>
      </div>
    </footer>
  );
}
