import { Workspace } from "@/features/workspace/workspace";
import { Replay } from "@/features/replay/replay";
import "@/components/ui/primitives.css";
import "@/features/workspace/workspace.css";

type SearchParameters = Promise<Record<string, string | string[] | undefined>>;

export default async function DemoPage({ searchParams }: { searchParams: SearchParameters }) {
  const parameters = await searchParams;
  if (typeof parameters.replay === "string") return <Replay slug={parameters.replay} />;
  if (
    process.env.CAREERMATCH_TEST_RUNTIME === "playwright" &&
    process.env.PLAYWRIGHT_TEST === "1" &&
    parameters.__cm_error === "1"
  )
    throw new Error("CM_FOUNDATION_TEST_ERROR");
  return <Workspace />;
}
