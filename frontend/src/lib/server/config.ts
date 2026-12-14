import "server-only";

import type { GatewayConfig } from "./gateway";

function origin(value: string | undefined, development: boolean): string | undefined {
  if (!value) return;
  try {
    const url = new URL(value);
    if (value !== url.origin && value !== `${url.origin}/`) return;
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol === "https:" || (development && loopback && url.protocol === "http:")) return url.origin;
  } catch {
    return;
  }
}

export function gatewayConfig(): GatewayConfig | undefined {
  const development = process.env.NODE_ENV === "development";
  const publicOrigin = origin(process.env.CM_PUBLIC_ORIGIN, development);
  const serviceToken = process.env.CM_SERVICE_TOKEN;
  const configuredBackend = process.env.CM_BACKEND_ORIGIN;
  let upstream = origin(configuredBackend, development);
  // The private HTTP hop may use a deployment's loopback/private service network.
  // The browser-facing origin still requires HTTPS in production.
  if (!upstream && configuredBackend) {
    try {
      const url = new URL(configuredBackend);
      if (url.protocol === "http:" && [url.origin, `${url.origin}/`].includes(configuredBackend)) upstream = url.origin;
    } catch {
      return;
    }
  }
  if (!upstream || !publicOrigin || upstream === publicOrigin || !serviceToken
    || !/^[!-~]{32,256}$/.test(serviceToken) || serviceToken.includes(",")) return;
  return { upstream, publicOrigin, serviceToken, secureCookies: !development || publicOrigin.startsWith("https:") };
}
