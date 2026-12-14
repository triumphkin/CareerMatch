/**
 * @param {{development: boolean, mode?: string | undefined, runner?: string | undefined, publicMode?: string | undefined}} input
 * @returns {boolean}
 */
export function assertFixtureRuntime(input) {
  if (input.publicMode !== undefined) {
    throw new Error("Public fixture activation is not supported.");
  }
  if (input.mode === undefined) return false;
  if (!input.development || input.mode !== "playwright" || input.runner !== "1") {
    throw new Error("Fixture runtime requires the isolated Playwright development server.");
  }
  return true;
}
