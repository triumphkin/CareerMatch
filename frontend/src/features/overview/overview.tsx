import Link from "next/link";
import { Accordion } from "@/components/ui/regions";
import { product } from "@/content/product";
import type { OverviewVideo } from "@/content/product";
import evaluation from "@/content/evaluation.generated.json";
import { Story, Seeker, Recruiter } from "./story";
import "@/components/ui/primitives.css";
import s from "./overview.module.css";

const questions = [
  [
    "Are these jobs real?",
    "V1 uses fictional jobs so you can test the idea. Live openings are part of the plan for V2.",
  ],
  [
    "Do I need my résumé?",
    "Start with a sample profile or upload your résumé. Add recent work, then check the details before you search.",
  ],
  [
    "What if the job leaves something out?",
    "CareerMatch flags the missing detail so you know what to ask before you apply.",
  ],
] as const;
const hiringQuestions = [
  [
    "Can I post a role today?",
    "This is a preview of the recruiter experience. V1 lets job seekers explore fictional roles. Recruiter accounts and live posting are still proposals.",
  ],
  [
    "Would this replace our hiring system?",
    "The proposed pilot would use one role alongside your existing process. Your team would handle interviews and offers as usual.",
  ],
  [
    "Who decides who gets an interview?",
    "Your hiring team. CareerMatch would highlight relevant work and unresolved questions. A missing detail would prompt a follow-up.",
  ],
] as const;

function Engineering({ snapshot }: { snapshot: typeof evaluation.snapshot }) {
  const [eligibility, sources, history, limits] = product.decisions;
  const decisions = [history, eligibility, limits, sources];
  return (
    <section id="architecture" className={s.info}>
      <div>
        <small>Inside V1　 /　 Engineering</small>
        <h2>How it works.</h2>
        <p>Python checks eligibility. Models help plan, explain and audit a search.</p>
        <a href="#stages">Explore how it works ↓</a>
      </div>
      <div id="stages">
        {product.stages.map((stage, i) => (
          <Accordion key={stage.title} title={stage.title}>
            <small>{stage.kind}</small>
            <p>{stage.detail}</p>
            <strong>{decisions[i]!.title}</strong>
            <p>{decisions[i]!.detail}</p>
            {i === 2 && <p>Possible correction — Verification → Matching, within the remaining budget.</p>}
          </Accordion>
        ))}
        <div className={s.metrics}>
          <strong>
            {snapshot.eligible_for_final_report ? "Final-report eligible evidence." : "Provisional evaluation."}
          </strong>
          <p>
            <b>{snapshot.recorded_attempts}</b> / {snapshot.expected_searches} planned searches recorded.{" "}
            {snapshot.completed_attempts} completed · {snapshot.partial_attempts} partial · {snapshot.failed_attempts}{" "}
            failed.
          </p>
          <p>
            Gold review {snapshot.gold_human_review_complete ? "complete" : "pending"}. Claim review{" "}
            {snapshot.claim_review_complete ? "complete" : "pending"}. Usage accounting{" "}
            {snapshot.usage_complete ? "complete" : "incomplete"}.
          </p>
          <Link href="/evaluation" prefetch={false}>
            Inspect the evaluation ↗
          </Link>
        </div>
      </div>
    </section>
  );
}

export function Overview({
  recruiter = false,
  video = product.video,
  snapshot = evaluation.snapshot,
}: {
  recruiter?: boolean;
  video?: OverviewVideo | null;
  snapshot?: typeof evaluation.snapshot;
}) {
  return (
    <div className={s.overview} id="overview" key={String(recruiter)}>
      <section className={s.hero}>
        <h1>{recruiter ? "Start with the work." : product.headline}</h1>
        <p>
          {recruiter
            ? "Find people who’ve tackled the problem your team needs to solve, even if they’ve never held the job title."
            : product.description}
        </p>
        <div className={s.landscape}>
          <div
            className={s.screen}
            data-side={recruiter ? "team" : "student"}
            style={{ backgroundImage: "url(/media/overview/" + (recruiter ? "hikers" : "ridge") + ".webp)" }}
          >
            <span>{recruiter ? "Recruiter preview" : "V1　/　Sample job"}</span>
            <div className={s.offer}>
              <div>
                <h2>{recruiter ? "A handbook that answers back" : "Search Quality Intern"}</h2>
                <p>
                  {recruiter
                    ? "Project submitted for Search Quality Intern"
                    : "Remote from India　 ·　 Students welcome"}
                </p>
              </div>
              <a className="action" href={recruiter ? "#candidate" : "#evidence"}>
                {recruiter ? "Review project" : "Why it fits"}
                <span aria-hidden="true">↘</span>
              </a>
            </div>
          </div>
        </div>
      </section>
      <Story recruiter={recruiter} />
      {recruiter ? <Recruiter /> : <Seeker />}
      <section id="faqs" className={s.info}>
        <div>
          <small>Good to know</small>
          <h2>{recruiter ? "Before you join." : "A few questions."}</h2>
        </div>
        <div>
          {(recruiter ? hiringQuestions : questions).map(([title, copy]) => (
            <Accordion key={title} title={title} defaultOpen>
              <p>{copy}</p>
            </Accordion>
          ))}
        </div>
      </section>
      {!recruiter && <Engineering snapshot={snapshot} />}
      {video && (
        <section id="walkthrough">
          <h2>Project walkthrough</h2>
          <video controls preload="none" poster={video.poster}>
            <source src={video.src} type="video/mp4" />
            <track kind="captions" src={video.captions} srcLang="en" label="English" default />
          </video>
          <p>
            <a href={video.transcript}>Read the transcript</a>
          </p>
        </section>
      )}
      <section className={s.final} id={recruiter ? "pilot" : "try"}>
        {recruiter ? (
          <>
            <small>Pilot proposal　 /　 One hiring team</small>
            <h2>Would you interview them?</h2>
            <p>
              Try the brief with one role. Compare time spent reviewing applications, repeat questions and promising
              candidates your usual screen missed.
            </p>
            <a href="#candidate" className="action">
              Review the sample <span aria-hidden="true">↗</span>
            </a>
            <Link href="/" className="action">
              See the seeker view <span aria-hidden="true">↗</span>
            </Link>
          </>
        ) : (
          <>
            <h2>Which job gets your evening?</h2>
            <p>Try a sample profile or bring your own résumé.</p>
            <Link href="/demo" className="action" prefetch={false}>
              Try the V1 demo <span aria-hidden="true">↗</span>
            </Link>
          </>
        )}
      </section>
      <div className={s.between}>
        <span>Built by Arjun Singh</span>
        <Link href="/about" prefetch={false}>
          About & résumé ↗
        </Link>
        <a href={product.github} target="_blank" rel="noopener noreferrer">
          Source on GitHub ↗
        </a>
      </div>
    </div>
  );
}
