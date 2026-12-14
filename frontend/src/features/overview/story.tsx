import Link from "next/link";
import { Rail } from "./preview";
import s from "./overview.module.css";

const application =
  "“This weekend I built a search tool for our college handbook. Can I show you how it found the answer on page 47?”";
const jobs = [
  [
    "AI Engineering Intern",
    "Chatbots",
    "Applicants must live in the US.",
    "Skip this one",
    "You need to work from India.",
  ],
  ["AI Research Intern", "Model testing", "Work remotely.", "Ask first", "“Can I work from India?”"],
  [
    "Search Quality Intern",
    "Document search",
    "Students can work remotely from India.",
    "Start here",
    "Both location and study status fit.",
  ],
] as const;
const versions = [
  [
    "Demo today",
    "You start a search.",
    "Review a résumé, add recent work and set your rules. Explore the reasons behind a shortlist of fictional jobs.",
    "/demo",
    "Try V1 ↗",
  ],
  [
    "Planned",
    "We keep looking.",
    "Choose a schedule. Get an alert when a new opening matches your search.",
    "#v2",
    "Preview V2 ↘",
  ],
  [
    "Future vision",
    "Your search evolves.",
    "As your goals and projects change, decide what CareerMatch should remember.",
    "#v3",
    "Preview V3 ↘",
  ],
] as const;
const review = [
  ["Role requirements", "Remote from India. Students welcome.", "The student is based in India."],
  ["Relevant work", "The demo links an answer to page 47.", "Ask to see the source page."],
  ["Still unclear", "Only one question appears in the demo.", "How does it handle missing facts?"],
] as const;
const benefits = [
  [
    "Set expectations early.",
    "Spell out where people can work, who can apply and what’s optional. Applicants can spot a deal-breaker before filling in a form.",
  ],
  [
    "Reach beyond job titles.",
    "Someone searching for “AI Intern” could discover your search quality role through a project they built for their college.",
  ],
  [
    "Give the panel a head start.",
    "Pass the hiring manager a project, the requirement it addresses and one open question. They can pick up the conversation there.",
  ],
] as const;

function Icon({ index }: { index: number }) {
  return (
    <svg
      aria-hidden="true"
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d={
          [
            "M16 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M14 15l7 7",
            "M3 18h18c-6-5 0-15-9-15S9 13 3 18M10 21h4",
            "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0",
            "M5 2h9l5 5v15H5zM9 12h6M9 16h4",
          ][index]
        }
      />
    </svg>
  );
}

export function Story({ recruiter }: { recruiter: boolean }) {
  return (
    <section id="story" className={s.split}>
      <div>
        <small>The story　 /　 {recruiter ? "Tuesday, 9:05 am" : "Sunday, 9:42 pm"}</small>
        <h2>
          {recruiter ? (
            <>
              Another résumé
              <br />
              says “Python.”
            </>
          ) : (
            <>
              Your résumé says
              <br />
              “Python.”
            </>
          )}
        </h2>
        <p>
          {recruiter
            ? "Your team needs a search tool that takes readers straight to the source. Plenty of applicants know Python. Who has solved this problem before?"
            : "This weekend, you built an app that answers questions about your college handbook. It even shows the page where it found the answer."}
        </p>
        <strong>{recruiter ? "Then you open a note from a student." : "How do you find a job that needs that?"}</strong>
        {recruiter && <Link href="/#story">Read the job seeker’s story ↘</Link>}
      </div>
      <div
        className={s.photo}
        style={{ backgroundImage: "url(/media/overview/" + (recruiter ? "meeting" : "study") + ".webp)" }}
      >
        <div className={s.note}>
          {recruiter ? (
            <>
              <small>From the applicant　 /　 Monday, 7:24 pm</small>
              <q>{application}</q>
            </>
          ) : (
            <>
              <strong>Can first-years join the robotics lab?</strong>
              <p>Yes. The lab is open to all students.</p>
              <a href="#evidence">
                <small>Student handbook　 /　 Page 47 ↘</small>
              </a>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export function Seeker() {
  return (
    <>
      <section id="jobs" className={s.ruled}>
        <div className={s.between}>
          <small>Try now　 /　 V1 demo</small>
          <span>Sample profile and fictional jobs</span>
        </div>
        <h2>Three internships. One evening.</h2>
        <p>
          You want an AI internship you can do from India while you finish college. You add your handbook project to
          your profile and start a search.
        </p>
        <strong>All three say “remote.” Which would you open first?</strong>
        <Rail label="Fictional internships">
          {jobs.map(([title, topic], i) => (
            <article key={title}>
              <small>0{i + 1}</small>
              <h3>{title}</h3>
              <p>Python · {topic}</p>
              <a href={"#fit-" + i} aria-label={"Check the fit for " + title}>
                Check the fit　↘
              </a>
            </article>
          ))}
        </Rail>
      </section>
      <section id="why">
        <small>Why CareerMatch　 /　 Monday, 7:11 pm</small>
        <h2>What a match score leaves out.</h2>
        <p>
          Search for “remote” and you’ll find all three. CareerMatch shows you the exact words that rule one out, the
          question to ask about another, and why the third fits.
        </p>
        <div className={s.rows}>
          {jobs.map(([title, , line, decision, reason], i) => (
            <div key={title} id={"fit-" + i} tabIndex={-1} data-tone={["skip", "ask", "fit"][i]}>
              <strong>
                <i aria-hidden="true">{["×", "?", "✓"][i]}</i>
                {title}
              </strong>
              <span>“{line}”</span>
              <span>
                <b>{decision}</b>
                {reason}
              </span>
            </div>
          ))}
        </div>
        <div className={s.between}>
          <a href="#jobs">Back to the three jobs ↗</a>
          <a href="#evidence">See the evidence ↘</a>
        </div>
      </section>
      <section id="evidence" className={s.evidence}>
        <div>
          <small>The job asks for</small>
          <q>“Help readers trace answers back to the original page.”</q>
          <hr />
          <small>You built</small>
          <q>A search tool that links each answer to a page in the handbook.</q>
        </div>
        <div>
          <h2>
            Search quality?
            <br />
            <em>That’s page 47.</em>
          </h2>
          <p>You searched for “AI Intern.” A different title led you to a team with a problem you’ve already solved.</p>
          <a href="#application">Lead with your weekend project. ↘</a>
        </div>
      </section>
      <section id="application" className={s.quote}>
        <small>Monday, 7:24 pm　 /　 Your application</small>
        <blockquote>{application}</blockquote>
        <Link className="action" href="/?view=recruiters#reply">
          See the recruiter’s reply <span aria-hidden="true">↘</span>
        </Link>
        <div className={s.panorama} />
      </section>
      <section id="roadmap">
        <small>What’s next　 /　 The roadmap</small>
        <h2>You keep building. We’ll keep looking.</h2>
        <Rail label="Roadmap">
          {versions.map(([when, title, copy, href, cta], i) => (
            <article key={title}>
              <small>
                <Icon index={i} /> V{i + 1}　 /　 {when}
              </small>
              <h3>{title}</h3>
              <p>{copy}</p>
              <Link href={href} prefetch={false}>
                {cta}
              </Link>
            </article>
          ))}
        </Rail>
      </section>
      <section id="v2" className={s.split}>
        <div>
          <small>V2　 /　 Planned</small>
          <h2>
            Close the tabs.
            <br />
            Keep the search.
          </h2>
          <p>
            Save your search for remote internships. Choose a daily or weekly check for new openings. Pause any time.
          </p>
          <p>Each alert would explain the match. Only you decide whether to apply.</p>
        </div>
        <div className={s.mock}>
          <small>Thursday　 /　 8:30 am</small>
          <div className={s.note}>
            <strong>
              <Icon index={1} /> CareerMatch
            </strong>
            <h3>A new role fits.</h3>
            <strong>Search Engineering Intern</strong>
            <p>
              Remote from India. Students welcome. Your handbook project shows the kind of search this team wants to
              build.
            </p>
          </div>
        </div>
      </section>
      <section id="v3" className={s.split}>
        <div className={s.paper}>
          <small>Next month　 /　 Profile review</small>
          <p>“I published the handbook app. I’d like to try backend roles too.”</p>
          <div className={s.note}>
            <strong>Update your search?</strong>
            <p>Add the published app and include backend internships. Keep your India requirement.</p>
            <b>✓　Only after you confirm</b>
          </div>
        </div>
        <div>
          <small>V3　 /　 Future vision</small>
          <h2>
            Your résumé can
            <br />
            catch up later.
          </h2>
          <p>
            Tell CareerMatch what changed. If you connect GitHub, it could also spot a new project and ask what you
            built.
          </p>
          <p>You choose which updates count and where you want to go next.</p>
        </div>
      </section>
    </>
  );
}

export function Recruiter() {
  return (
    <>
      <section id="candidate" className={s.ruled}>
        <small>Candidate review　 /　 Fictional example</small>
        <h2>What would you ask first?</h2>
        <p>
          The applicant shared a demo. It answers a question about the robotics lab and opens the right page in the
          handbook. Here’s what the demo shows and what’s still open.
        </p>
        <div className={s.rows}>
          {review.map(([title, fact, question], i) => (
            <div key={title} data-tone={i === 2 ? "ask" : "fit"}>
              <strong>
                <i aria-hidden="true">{i === 2 ? "?" : "✓"}</i>
                {title}
              </strong>
              <span>{fact}</span>
              <span>{question}</span>
            </div>
          ))}
        </div>
      </section>
      <section id="reply" className={s.quote}>
        <div className={s.reply}>
          <small>Your reply　 /　 Tuesday, 9:12 am</small>
          <blockquote>“Show me how it found page 47. Then let’s try a question the handbook can’t answer.”</blockquote>
          <p>Now you can see how the candidate tests their work and explains its limits.</p>
        </div>
        <Link className="action" href="/#application">
          Read the application <span aria-hidden="true">↗</span>
        </Link>
      </section>
      <section id="why">
        <small>Why join CareerMatch?</small>
        <h2>A clearer role works both ways.</h2>
        <p>
          Candidates can decide whether to apply. Your team can spend the first call exploring the work that brought
          them here.
        </p>
        <Rail label="Recruiter benefits">
          {benefits.map(([title, copy], i) => (
            <article key={title}>
              <small>
                <Icon index={i === 0 ? 3 : i === 1 ? 0 : 2} />
              </small>
              <h3>{title}</h3>
              <p>{copy}</p>
            </article>
          ))}
        </Rail>
        <div className={s.panorama} style={{ backgroundImage: "url(/media/overview/paths.webp)" }} />
      </section>
      <section id="brief" className={s.split}>
        <div>
          <small>How it works　 /　 Proposed recruiter tools</small>
          <h2>Bring one open role.</h2>
          <p>
            Start with a task a new hire might tackle in their first week. Invite applicants to share something they’ve
            already made.
          </p>
          <p>
            A class project, a short write-up or a demo can all start the conversation. Candidates choose what they
            share.
          </p>
          <a href="#pilot" className="action">
            Plan a pilot <span aria-hidden="true">↘</span>
          </a>
        </div>
        <div className={s.paper}>
          <small>Sample role brief</small>
          <h3>Search Quality Intern</h3>
          <dl>
            <dt>The first task</dt>
            <dd>Help a reader check an answer against the original document.</dd>
            <dt>Who can apply</dt>
            <dd>Students working remotely from India. Prior employment is optional.</dd>
            <dt>What to share</dt>
            <dd>An existing project and one example where your approach fell short.</dd>
          </dl>
        </div>
      </section>
    </>
  );
}
