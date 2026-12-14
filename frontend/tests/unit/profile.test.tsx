import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import capabilities from "../../../tests/fixtures/web/capabilities.json";
import sample from "../../../tests/fixtures/web/sample_profile.json";
import type { Capabilities, ProfileView } from "@/lib/api/generated/web-contract";
import { EvidenceReview, ProfileInput } from "@/features/profile/profile";

const caps = { ...capabilities.payload, sample: { available: true, reason_code: null }, fresh_extraction: { available: true, reason_code: null }, upload_limits: { max_pdf_bytes: 3145728, max_name_chars: 200, max_text_chars: 100000, max_request_bytes: 3670016, accepted_media_types: ["application/pdf"] } } as Capabilities;
const draft = sample.payload as ProfileView;

it("retains text and the operation key across a failed submission", async () => {
  const create = vi.fn().mockRejectedValueOnce(new Error("failed")).mockResolvedValueOnce(draft);
  const onDraft = vi.fn();
  render(<ProfileInput capabilities={caps} createDraft={create} onDraft={onDraft} />);
  fireEvent.click(screen.getByLabelText("Pasted text"));
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Alex" } });
  fireEvent.change(screen.getByLabelText("Résumé text"), { target: { value: "Python work" } });
  fireEvent.click(screen.getByText("Create draft"));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByText("Create draft"));
  await waitFor(() => expect(onDraft).toHaveBeenCalledWith(draft));
  expect(create.mock.calls[0]?.[0]).toEqual(create.mock.calls[1]?.[0]);
});

it("preserves exact evidence as text and reports exclusions and self-reports", () => {
  const change = vi.fn();
  render(<EvidenceReview draft={draft} preview={null} onChange={change} />);
  fireEvent.click(screen.getByLabelText("Python"));
  fireEvent.change(screen.getByLabelText("Skill"), { target: { value: "Rust" } });
  fireEvent.change(screen.getByLabelText("Statement"), { target: { value: "<script>unsafe</script>" } });
  fireEvent.click(screen.getByText("Add statement"));
  expect(screen.getByText(/<script>unsafe<\/script>/)).toBeInTheDocument();
  expect(change).toHaveBeenLastCalledWith({ confirmedEvidenceIds: [draft.evidence[1]!.evidence_id], selfReportedSkills: [{ skill: "Rust", statement: "<script>unsafe</script>" }] });
});

it.each([
  [new File([], "empty.pdf", { type: "application/pdf" }), "empty or exceeds"],
  [new File(["text"], "wrong.txt", { type: "text/plain" }), "Choose a PDF"],
  [new File([new Uint8Array(3145729)], "large.pdf", { type: "application/pdf" }), "empty or exceeds"],
])("rejects an invalid PDF before submission", (file, message) => {
  const create = vi.fn();
  render(<ProfileInput capabilities={caps} createDraft={create} onDraft={vi.fn()} />);
  fireEvent.click(screen.getByLabelText("PDF"));
  fireEvent.change(screen.getByLabelText("PDF file"), { target: { files: [file] } });
  expect(screen.getByRole("alert")).toHaveTextContent(message);
  expect(create).not.toHaveBeenCalled();
});

it("ignores a late draft after replacement and suppresses double submission", async () => {
  const pending = Promise.withResolvers<ProfileView>();
  const create = vi.fn().mockReturnValue(pending.promise);
  const accept = vi.fn();
  render(<ProfileInput capabilities={caps} createDraft={create} onDraft={accept} />);
  fireEvent.click(screen.getByText("Create draft"));
  fireEvent.click(screen.getByText("Create draft"));
  expect(create).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByLabelText("Pasted text"));
  pending.resolve(draft);
  await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
  expect(accept).not.toHaveBeenCalled();
});

it("rejects multiple dropped files and requires a name for pasted text", () => {
  const create = vi.fn();
  render(<ProfileInput capabilities={caps} createDraft={create} onDraft={vi.fn()} />);
  fireEvent.click(screen.getByLabelText("PDF"));
  fireEvent.drop(screen.getByLabelText("PDF file").parentElement!.parentElement!, {
    dataTransfer: { files: [new File(["pdf"], "a.pdf"), new File(["pdf"], "b.pdf")] },
  });
  expect(screen.getByRole("alert")).toHaveTextContent("Choose one PDF");
  fireEvent.click(screen.getByLabelText("Pasted text"));
  fireEvent.change(screen.getByLabelText("Résumé text"), { target: { value: "Python" } });
  fireEvent.click(screen.getByText("Create draft"));
  expect(screen.getByRole("alert")).toHaveTextContent("Enter your name");
  expect(create).not.toHaveBeenCalled();
});
