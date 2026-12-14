"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import { isCurrentRoute, navigation, pageTitle } from "@/content/navigation";

function StoryLinks({ recruiter = false }) {
  return (
    <>
      <div className="audience">
        <Link href="/" aria-current={!recruiter ? "page" : undefined}>
          For job seekers
        </Link>
        <Link href="/?view=recruiters" aria-current={recruiter ? "page" : undefined}>
          For recruiters
        </Link>
      </div>
      <div className="story-links">
        <a href="#story">The story</a>
        <a href="#why">{recruiter ? "Why join" : "Why us"}</a>
        {recruiter ? <a href="#brief">How it works</a> : <a href="#roadmap">Roadmap</a>}
        <a href="#faqs">FAQs</a>
      </div>
    </>
  );
}

function StoryNavigation() {
  return <StoryLinks recruiter={useSearchParams()?.get("view") === "recruiters"} />;
}

export function Navigation() {
  const pathname = usePathname() ?? "/";
  const menu = useRef<HTMLDetailsElement>(null);
  const home = pathname === "/";
  useEffect(() => {
    if (home) return;
    const wide = window.matchMedia("(min-width: 43.01rem)");
    const sync = () => {
      if (menu.current) menu.current.open = wide.matches;
    };
    sync();
    wide.addEventListener("change", sync);
    return () => wide.removeEventListener("change", sync);
  }, [home]);
  return (
    <nav
      aria-label="Main navigation"
      className="site-navigation"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menu.current?.open && !window.matchMedia("(min-width: 43.01rem)").matches) {
          menu.current.open = false;
          menu.current.querySelector("summary")?.focus();
        }
      }}
    >
      <title>{pageTitle(pathname)}</title>
      {home ? (
        <Suspense fallback={<StoryLinks />}>
          <StoryNavigation />
        </Suspense>
      ) : (
        <>
          <details open className="page-menu" ref={menu}>
            <summary>Menu</summary>
            <div
              onClick={() => {
                if (menu.current && !window.matchMedia("(min-width: 43.01rem)").matches) menu.current.open = false;
              }}
            >
              {navigation
                .filter(({ href }) => href !== "/demo")
                .map(({ href, label }) => (
                  <Link
                    key={href}
                    href={href}
                    prefetch={false}
                    aria-current={isCurrentRoute(pathname, href) ? "page" : undefined}
                  >
                    {label}
                  </Link>
                ))}
            </div>
          </details>
        </>
      )}
      <Link className="action" href="/demo" prefetch={false} aria-current={pathname === "/demo" ? "page" : undefined}>
        Try V1 <span aria-hidden="true">↘</span>
      </Link>
    </nav>
  );
}
