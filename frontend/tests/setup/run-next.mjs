import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import "./check-runtime.mjs";

const [mode, ...arguments_] = process.argv.slice(2);
const cli = fileURLToPath(new URL("../../node_modules/next/dist/bin/next", import.meta.url));
const cwd = fileURLToPath(new URL("../..", import.meta.url));
const environment = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
// No backend credential is needed by these placeholders or their test servers.
for (const key of ["GEMINI_API_KEY", "GOOGLE_API_KEY", "DATABASE_URL", "CAREERMATCH_SERVICE_SECRET"]) {
  delete environment[key];
}
let child;
let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => { stopping = true; child?.kill(signal); });
}
function run(argumentsToNext, env = environment) {
  return new Promise((resolve) => {
    child = spawn(process.execPath, [cli, ...argumentsToNext], { cwd, env, stdio: "inherit" });
    child.once("error", () => { console.error("Unable to start the frontend process."); resolve(1); });
    child.once("exit", (code) => resolve(code ?? 1));
  });
}
if (process.exitCode) {
  // Runtime check failed before launching framework code.
} else if (mode === "serve-production-tests") {
  if (environment.CAREERMATCH_TEST_RUNTIME !== undefined || environment.PLAYWRIGHT_TEST !== "1") {
    throw new Error("Production test server requires the runner and forbids fixture mode.");
  }
  const code = await run(["build"]);
  process.exitCode = code === 0 && !stopping ? await run(["start", "--hostname", "127.0.0.1", "--port", "3100"]) : code;
} else if (mode === "serve-fixture-tests") {
  if (environment.PLAYWRIGHT_TEST !== "1") throw new Error("Fixture server requires Playwright.");
  process.exitCode = await run(["dev", "--hostname", "127.0.0.1", "--port", "3101"], { ...environment, CAREERMATCH_TEST_RUNTIME: "playwright" });
} else if (["dev", "build", "start"].includes(mode)) {
  process.exitCode = await run([mode, ...arguments_]);
} else {
  console.error("Unknown frontend command.");
  process.exitCode = 1;
}
