export type OverviewVideo = {
  src: string;
  poster: string;
  captions: string;
  transcript: string;
};

export const product = {
  headline: "Worth applying for?",
  description: "CareerMatch compares job listings with your skills and what you need. See where to apply, what to ask and which jobs to skip.",
  github: "https://github.com/triumphkin/CareerMatch",
  video: null as OverviewVideo | null,
  decisions: [
    {
      title: "Eligibility stays explicit.",
      detail: "Python evaluates hard requirements as pass, fail or unknown. All three evaluation variants use the same deterministic gates and retrieval pipeline.",
    },
    {
      title: "Every supported match has a source.",
      detail: "Candidate evidence and job excerpts are pinned to the run. Reference checks validate citation IDs. Semantic accuracy still requires review.",
    },
    {
      title: "Preferences have a history.",
      detail: "Each search pins a profile and preference version. A later edit cannot silently change the inputs behind an earlier recommendation.",
    },
    {
      title: "Agent work has limits.",
      detail: "Discovery, Matching and Verification run within a model-call and time budget. A correction is a possible bounded branch. Evaluation compares quality, latency and cost against simpler variants.",
    },
  ] as const,
  stages: [
    { title: "Review your evidence", kind: "Python + your confirmation", detail: "Extraction produces a draft. You review résumé evidence and add recent skills as self-reported statements before confirming." },
    { title: "Discover and retrieve", kind: "Discovery model + deterministic retrieval", detail: "Discovery plans a search. PostgreSQL retrieval finds candidates and Python applies normalized eligibility constraints." },
    { title: "Match and verify", kind: "Batched model calls + Python reference checks", detail: "Matching explains supported fits. Verification audits claims. A bounded correction may return to Matching when needed." },
    { title: "Inspect the shortlist", kind: "Saved results + pinned source excerpts", detail: "Accepted roles, review-needed cases and similar rejected roles keep their evidence and uncertainty visible." },
  ],
};
