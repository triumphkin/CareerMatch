import { test as base, expect } from "@playwright/test";
import { allowedRequest, allowedSocket } from "./network-policy";

export const test = base.extend<{ networkGuard: void }>({
  networkGuard: [async ({ context }, use) => {
    const blocked: string[] = [];
    const errors: string[] = [];
    await context.route("**/*", async (route) => {
      const request = route.request();
      if (allowedRequest(request.url(), request.method())) await route.continue();
      else {
        const url = new URL(request.url());
        blocked.push(`${request.method()} ${url.origin}${url.pathname}`);
        await route.abort("blockedbyclient");
      }
    });
    await context.routeWebSocket("**/*", (socket) => {
      if (allowedSocket(socket.url())) socket.connectToServer();
      else {
        const url = new URL(socket.url());
        blocked.push(`WebSocket ${url.origin}${url.pathname}`);
        socket.close();
      }
    });
    context.on("page", (page) => page.on("pageerror", (error) => {
      // Do not expose arbitrary application error bodies in reports.
      errors.push(error.message.includes("CM_FOUNDATION_TEST_ERROR") ? "CM_FOUNDATION_TEST_ERROR" : "Unexpected page error");
    }));
    await use();
    expect(blocked, "Browser fixture must reject all unexpected network traffic").toEqual([]);
    expect(errors, "Error boundaries must leave no uncaught page errors").toEqual([]);
  }, { auto: true }],
});
export { expect };
