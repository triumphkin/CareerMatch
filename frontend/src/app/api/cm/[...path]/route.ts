import { gatewayConfig } from "@/lib/server/config";
import { handleGateway } from "@/lib/server/gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function gateway(request: Request) {
  return handleGateway(request, gatewayConfig());
}

export { gateway as GET, gateway as POST, gateway as PATCH, gateway as DELETE };
