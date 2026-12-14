import { readFileSync } from "node:fs";

const pinned = readFileSync(new URL("../../.node-version", import.meta.url), "utf8").trim();
if (process.versions.node !== pinned) {
  console.error(`This frontend pins Node ${pinned}; select that runtime before installing or building.`);
  process.exitCode = 1;
}
