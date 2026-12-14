import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { compile } from "json-schema-to-typescript";

const source = new URL("../../../../../docs/frontend/web-contract.generated.json", import.meta.url);
const target = new URL("./web-contract.ts", import.meta.url);
const runtimeTarget = new URL("./wire-schema.json", import.meta.url);
const bytes = await readFile(source);
const artifact = JSON.parse(bytes.toString("utf8"));
if (artifact.contract_version !== 1 || artifact.status !== "planned" || artifact.runtime_openapi_verified !== false || !artifact.$defs || !artifact.contracts) {
  throw new Error("Expected the frozen planned F01 contract artifact.");
}
const hash = createHash("sha256").update(bytes).digest("hex");
const schema = {
  title: "PlannedWebContracts",
  type: "object",
  additionalProperties: false,
  properties: artifact.contracts,
  required: Object.keys(artifact.contracts),
  $defs: artifact.$defs,
};
const types = await compile(schema, "PlannedWebContracts", {
  bannerComment: `/* Generated from the planned F01 contract. Do not edit.\n * Source SHA-256: ${hash}\n * Types do not validate runtime payloads or prove route implementation.\n */`,
  additionalProperties: false,
  unknownAny: true,
  unreachableDefinitions: true,
  style: { singleQuote: false, semi: true, trailingComma: "all" },
});
const routes = Object.fromEntries(artifact.routes.map(({ method, path, ...route }) => [
  `${method} ${path.slice("/web/v1".length)}`,
  {
    authority: route.authority,
    request: route.request,
    response: route.response,
    browserResponse: route.browser_response,
    idempotent: route.idempotency_key_required,
    statuses: route.success_statuses,
  },
]));
const output = types + `\nexport const gatewayRoutes = ${JSON.stringify(routes, null, 2)} as const;\n`;
const runtime = JSON.stringify({
  $defs: artifact.$defs,
  contracts: artifact.contracts,
  safe_error_messages: artifact.safe_error_messages,
  error_http_status: artifact.error_http_status,
  task_to_legacy: artifact.task_to_legacy,
}) + "\n";
if (process.argv.includes("--check")) {
  const current = await readFile(target, "utf8").catch(() => null);
  const currentRuntime = await readFile(runtimeTarget, "utf8").catch(() => null);
  if (current !== output || currentRuntime !== runtime) {
    console.error("Generated web types or runtime schema are missing or stale. Run types:generate.");
    process.exitCode = 1;
  } else {
    console.log("Generated types match the frozen F01 artifact.");
  }
} else if (process.argv.length === 2) {
  await writeFile(target, output);
  await writeFile(runtimeTarget, runtime);
  console.log("Generated planned web transport types.");
} else {
  console.error("Only --check is supported.");
  process.exitCode = 1;
}
