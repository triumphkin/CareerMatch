import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";
import { assertFixtureRuntime } from "./tests/setup/runtime.mjs";

export default function nextConfig(phase) {
  const fixtures = assertFixtureRuntime({
    development: phase === PHASE_DEVELOPMENT_SERVER,
    mode: process.env.CAREERMATCH_TEST_RUNTIME,
    runner: process.env.PLAYWRIGHT_TEST,
    publicMode: process.env.NEXT_PUBLIC_CM_FIXTURES,
  });
  return {
    reactStrictMode: true,
    poweredByHeader: false,
    distDir: fixtures ? ".next-fixtures" : ".next",
  };
}
