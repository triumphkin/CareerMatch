import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import capabilities from "../../../tests/fixtures/web/capabilities.json";
import confirmation from "../../../tests/fixtures/web/confirmation.json";
import type { Capabilities } from "@/lib/api/generated/web-contract";
import { isDto } from "@/lib/api/schemas";
import { PreferenceEditor, validatePreferences } from "@/features/preferences/editor";
import type { PreferenceDraft } from "@/features/preferences/editor";

const caps = capabilities.payload as Capabilities;
const confirmed = confirmation.payload;
if (!isDto("ConfirmInput", confirmed)) throw new Error("Invalid confirmation fixture");
const initial = { hard: confirmed.hard_constraints, soft: confirmed.soft_preferences };

describe("preference requirements", () => {
  it.each([
    [[], [], "Select at least one work mode."],
    [["hybrid"], [], "Choose at least one office city for hybrid or onsite work."],
    [["remote"], [], null],
  ] as const)("validates modes %s and cities %s", (modes, cities, expected) => {
    const hard: PreferenceDraft["hard"] = { ...initial.hard, allowed_work_modes: [...modes], allowed_cities: [...cities] };
    expect(validatePreferences({ ...initial, hard }, caps)).toBe(expected);
  });

  it("keeps edits when saving fails", async () => {
    const save = vi.fn().mockRejectedValue(new Error("offline"));
    render(<PreferenceEditor capabilities={caps} origin="personal" initial={initial} saved={{ profile_id: "p", version: 1, updated_at: "2026-01-01T00:00:00Z", hard_constraints: initial.hard, soft_preferences: initial.soft }} onConfirm={vi.fn()} onSave={save} refresh={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Target roles, one per line"), { target: { value: "Engineer" } });
    fireEvent.change(screen.getByLabelText("Reason for change"), { target: { value: "New target" } });
    fireEvent.click(screen.getByText("Save preferences"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Your edits are retained");
    expect(screen.getByLabelText("Target roles, one per line")).toHaveValue("Engineer");
  });
});

it.each([0, 0.5, -1, Infinity, NaN])("checks listing experience bound %s", (value) => {
  const issue = validatePreferences({ ...initial, hard: { ...initial.hard, max_required_yoe: value } }, caps);
  expect(issue === null).toBe(Number.isFinite(value) && value >= 0);
});

it("retains edits through a conflict and requires explicit reapplication", async () => {
  const saved = { profile_id: "p", version: 1, updated_at: "2026-01-01T00:00:00Z", hard_constraints: initial.hard, soft_preferences: initial.soft };
  const save = vi.fn().mockRejectedValueOnce({ code: "version_conflict" }).mockResolvedValue({ ...saved, version: 3 });
  render(<PreferenceEditor capabilities={caps} initial={initial} origin="personal" saved={saved} onConfirm={vi.fn()} onSave={save} refresh={async () => ({ ...saved, version: 2 })} />);
  fireEvent.change(screen.getByLabelText("Target roles, one per line"), { target: { value: "New role" } });
  fireEvent.change(screen.getByLabelText("Reason for change"), { target: { value: "Changed goal" } });
  fireEvent.click(screen.getByText("Save preferences"));
  await screen.findByText("Current saved preferences, version 2");
  expect(screen.getByText("Save preferences")).toBeDisabled();
  expect(screen.getByLabelText("Target roles, one per line")).toHaveValue("New role");
  fireEvent.click(screen.getByText("Reapply my edits against version 2"));
  fireEvent.click(screen.getByText("Save preferences"));
  expect(save.mock.calls[1]?.[1]).toBe(2);
});

it.each([
  ["Bangalore", "Bengaluru"], [" bombay ", "Mumbai"], ["Unknown city", "Unknown city"],
])("canonicalizes %s without losing unknown cities", async (input, expected) => {
  const { canonicalCity } = await import("@/features/preferences/editor");
  expect(canonicalCity(input, caps.supported_cities)).toBe(expected);
});

it.each(["preferred_skills", "target_roles"] as const)("rejects duplicate %s", (field) => {
  expect(validatePreferences({ ...initial, soft: { ...initial.soft, [field]: ["Python", " python "] } }, caps)).not.toBeNull();
});
