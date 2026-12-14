"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TechnicalPane, Events, Outcome } from "@/features/workspace/technical";
import { Results } from "@/features/results/results";
import { sameRun } from "@/features/results/evidence-links";
import { isDto } from "@/lib/api/schemas";
import type { Replay as ReplayData } from "@/lib/api/generated/web-contract";
import { useReducedMotion } from "@/lib/motion/presence";
import saved from "@/content/replays/manifest.generated.json";
import "@/components/ui/primitives.css";
import styles from "./replay.module.css";

export function parseManifest(value: unknown): ReplayData | null {
  if (
    !value ||
    typeof value !== "object" ||
    !("replay" in value) ||
    !("version" in value) ||
    value.version !== 1 ||
    !("mode" in value) ||
    value.mode !== "illustrative" ||
    !isDto("Replay", value.replay)
  )
    return null;
  const replay = value.replay;
  if (
    replay.result.provenance.execution_mode !== value.mode ||
    !replay.result.provenance.used_mock_fallback ||
    !sameRun(replay.result, replay.evidence)
  )
    return null;
  const events = replay.events;
  if (
    events.some(
      (event, i) =>
        event.run_id !== replay.result.run_id ||
        event.task_id !== replay.result.task_id ||
        (i > 0 && event.seq <= events[i - 1]!.seq),
    )
  )
    return null;
  const refs = new Set([
    ...Object.keys(replay.evidence.candidate_evidence),
    ...Object.values(replay.evidence.jobs).flatMap((job) => Object.keys(job.excerpts)),
    ...replay.evidence.unavailable_references.map((ref) => ref.reference_id),
  ]);
  if (
    [...replay.result.shortlist, ...replay.result.needs_review_list].some((job) =>
      job.supported_matches.some((claim) =>
        [...claim.candidate_evidence_ids, ...claim.job_excerpt_ids].some((id) => !refs.has(id)),
      ),
    )
  )
    return null;
  return replay;
}

export function Replay({ slug, manifest = saved }: { slug: string; manifest?: unknown }) {
  const replay = parseManifest(manifest);
  if (!replay || slug !== replay.scenario_slug)
    return (
      <section>
        <h1>Walkthrough unavailable</h1>
        <p>This public example could not be validated.</p>
        <Link href="/demo">Open the workspace</Link>
      </section>
    );
  return <Playback key={slug} replay={replay} />;
}

function Playback({ replay }: { replay: ReplayData }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const reduced = useReducedMotion();
  const last = Math.max(0, replay.events.length - 1);
  useEffect(() => {
    if (!playing || reduced || index >= last) return;
    const timer = setTimeout(() => setIndex((value) => Math.min(value + 1, last)), 1200);
    return () => clearTimeout(timer);
  }, [playing, reduced, index, last]);
  const event = replay.events[index];
  return (
    <div className={styles.replay}>
      <header className={styles.banner}>
        <p>
          <strong>Illustrative walkthrough · Synthetic listings</strong>
        </p>
        <h1>{replay.title}</h1>
        <p>
          Authored fictional example. No provider execution was recorded. Your private draft is preserved in the
          workspace.
        </p>
        <Link href="/demo">Return to your workspace</Link>
      </header>
      <div className="cm-workspace-panes">
        <TechnicalPane>
          <small>Illustrative events only</small>
          <Events events={replay.events.slice(0, index + 1)} />
          {index === last && <Outcome result={replay.result} />}
        </TechnicalPane>
        <div className="cm-controls">
          <section aria-labelledby="playback-title">
            <h2 id="playback-title">Explore the example</h2>
            <p>
              Illustrative playback advances every 1.2 seconds. Original event timestamps and durations are displayed
              separately. Only the supplied events are shown.
            </p>
            {reduced && <p>Reduced motion is enabled. Use stage buttons to explore at your own pace.</p>}
            <div className={styles.controls}>
              <button disabled={reduced || index >= last || !replay.events.length} onClick={() => setPlaying(!playing)}>
                {playing && index < last ? "Pause" : "Play"}
              </button>
              <button
                onClick={() => {
                  setPlaying(false);
                  setIndex(0);
                }}
              >
                Restart
              </button>
            </div>
            <nav aria-label="Walkthrough stages">
              <ol>
                {replay.events.map((item, i) => (
                  <li key={item.seq}>
                    <button
                      aria-current={i === index ? "step" : undefined}
                      onClick={() => {
                        setPlaying(false);
                        setIndex(i);
                      }}
                    >
                      {item.stage} · {item.kind.replaceAll("_", " ")}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
            {event ? (
              <div role="status">
                <p>
                  Selected event {event.seq} · {event.stage} · {event.kind.replaceAll("_", " ")}
                </p>
                <p>
                  Original event timestamp <time dateTime={event.occurred_at}>{event.occurred_at}</time>. Original
                  duration {event.duration_ms == null ? "unavailable" : event.duration_ms + " ms"}.
                </p>
              </div>
            ) : (
              <p>No events supplied. Results remain inspectable below.</p>
            )}
          </section>
          <section>
            <h2>Example results</h2>
            <p>These results belong to this fictional example.</p>
            <Results result={replay.result} snapshot={replay.evidence} readOnly />
          </section>
        </div>
      </div>
    </div>
  );
}
