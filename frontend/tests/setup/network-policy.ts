const origins = new Set(["http://127.0.0.1:3100", "http://127.0.0.1:3101"]);
const pages = new Set(["/", "/demo", "/evaluation", "/about", "/missing-foundation-page"]);

export function allowedRequest(address: string, method: string): boolean {
  const url = new URL(address);
  if (!origins.has(url.origin)) return false;
  if (method === "GET" && ["/api/cm/capabilities", "/api/cm/session", "/api/cm/session/deletion"].includes(url.pathname)) return true;
  if (method === "GET" && /^\/media\/overview\/(ridge|hikers|meeting|study|paths|coast)\.webp$/.test(url.pathname)) return true;
  if (method === "GET" && (pages.has(url.pathname) || url.pathname.startsWith("/_next/"))) return true;
  if (url.origin === "http://127.0.0.1:3101" && method === "GET" && url.pathname === "/__nextjs_font/geist-latin.woff2") return true;
  // Next's development overlay resolves only the deliberately thrown local error.
  return url.origin === "http://127.0.0.1:3101" && method === "POST" && url.pathname === "/__nextjs_original-stack-frames";
}

export function allowedSocket(address: string): boolean {
  const url = new URL(address);
  return url.origin === "ws://127.0.0.1:3101" && url.pathname === "/_next/hmr";
}
