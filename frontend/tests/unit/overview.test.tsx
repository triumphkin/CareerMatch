import { fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Overview } from "@/features/overview/overview";
import { product } from "@/content/product";
import saved from "@/content/evaluation.generated.json";

test("approved story and useful links render without a media placeholder", () => {
  const { container } = render(<Overview />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(product.headline);
  expect(screen.getByText(product.description)).toBeVisible();
  expect(screen.getByRole("link", { name: /Try the V1 demo/ })).toHaveAttribute("href", "/demo");
  expect(screen.getByRole("link", { name: /Explore how it works/ })).toHaveAttribute("href", "#stages");
  expect(screen.getByRole("link", { name: /About & résumé/ })).toHaveAttribute("href", "/about");
  expect(screen.getByRole("link", { name: /Source on GitHub/ })).toHaveAttribute("href", product.github);
  expect(container.querySelector("video")).toBeNull();
});

test.each([true, false])("evaluation status and counts come from the supplied artifact, eligible=%s", (eligible) => {
  const snapshot = { ...saved.snapshot, eligible_for_final_report: eligible, recorded_attempts: 8,
    expected_searches: 42, complete: eligible, gold_human_review_complete: eligible };
  render(<Overview snapshot={snapshot} />);
  expect(screen.getByText(/42 planned/)).toBeVisible();
  expect(screen.getByText("8")).toBeVisible();
  expect(screen.getByText(eligible ? /Final-report eligible evidence/ : /Provisional evaluation/)).toBeVisible();
  expect(screen.getByRole("link", { name: /Inspect the evaluation/ })).toHaveAttribute("href", "/evaluation");
});

test("illustration and source text survive server rendering without animation", () => {
  const html = renderToStaticMarkup(<Overview />);
  for (const text of ["fictional jobs", "Applicants must live in the US.", "Skip this one", "fit-0", "Eligibility stays explicit."]) {
    expect(html).toContain(text);
  }
  expect(html).toContain('id="architecture"');
  expect(html).toContain("Possible correction");
  expect(html).not.toContain("<video");
});

test("native illustration and architecture disclosures expose exact details", () => {
  render(<Overview />);
  const rejection = screen.getByRole("link", { name: "Check the fit for AI Engineering Intern" });
  expect(rejection).toHaveAttribute("href", "#fit-0");
  expect(document.getElementById("fit-0")).toHaveTextContent("You need to work from India.");
  expect(screen.getByRole("link", { name: /See the recruiter’s reply/ })).toHaveAttribute("href", "/?view=recruiters#reply");
  for (const stage of product.stages) {
    fireEvent.click(screen.getByText(stage.title));
    expect(screen.getByText(stage.detail)).toBeVisible();
  }
});

test("an explicitly supplied approved-video configuration has controls, captions and transcript", () => {
  const video = { src: "/media/overview/test.mp4", poster: "/media/overview/test.webp",
    captions: "/media/overview/test.vtt", transcript: "/media/overview/test.txt" };
  const { container } = render(<Overview video={video} />);
  const player = container.querySelector("video")!;
  expect(player).toHaveAttribute("controls");
  expect(player).toHaveAttribute("preload", "none");
  expect(player).not.toHaveAttribute("autoplay");
  expect(player.querySelector("track")).toHaveAttribute("src", video.captions);
  expect(screen.getByRole("link", { name: "Read the transcript" })).toHaveAttribute("href", video.transcript);
});

test("recruiter preview links the reply to the application and labels proposals", () => {
  render(<Overview recruiter />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Start with the work.");
  expect(screen.getByText(/Recruiter accounts and live posting/)).toBeVisible();
  expect(screen.getByRole("link", { name: /Read the application/ })).toHaveAttribute("href", "/#application");
  expect(document.getElementById("reply")).toHaveTextContent("Show me how it found page 47");
});
