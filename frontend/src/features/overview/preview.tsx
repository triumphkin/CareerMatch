"use client";

import { Children, useRef, useState } from "react";
import type { ReactNode } from "react";
import styles from "./overview.module.css";

// Native scrolling keeps vertical panning, trackpads and browser navigation intact.
export function Rail({ children, label }: { children: ReactNode; label: string }) {
  const last = Children.count(children) - 1;
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  function move(to: number) {
    const el = track.current;
    if (el) el.scrollTo({ left: ((el.scrollWidth - el.clientWidth) * to) / last });
  }
  return (
    <>
      <div className={styles.controls} role="group" aria-label={label}>
        <button aria-label="Previous card" disabled={index === 0} onClick={() => move(index - 1)}>
          ←
        </button>
        <span>
          {index + 1} / {last + 1}
        </span>
        <button aria-label="Next card" disabled={index === last} onClick={() => move(index + 1)}>
          →
        </button>
      </div>
      <div
        ref={track}
        role="region"
        aria-label={label}
        tabIndex={0}
        className={styles.rail}
        onScroll={({ currentTarget: el }) => {
          const width = el.scrollWidth - el.clientWidth;
          setIndex(width ? Math.max(0, Math.min(last, Math.round((last * el.scrollLeft) / width))) : 0);
        }}
      >
        {children}
      </div>
    </>
  );
}
